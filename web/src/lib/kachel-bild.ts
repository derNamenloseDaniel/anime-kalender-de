import { bildFertig, type Bild } from './bild-fertig.ts'
import { coverBild, KACHEL_DICHTE } from './cover.ts'

/** Die `sizes`-Angabe der Datenbank-Kachel: Spaltenbreite je Fensterbreite (2, 3, 5 und 6 Spalten). */
export const KACHEL_SIZES = '(min-width: 1280px) min(17vw, 262px), (min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw'

/**
 * Das Cover einer Datenbank-Kachel (`src`, `srcSet`, `sizes`); die Kachel ist höchstens 262 px breit, das Bild bis Dichte 1,5
 * (AniList `medium` statt `large`, TMDB höchstens `w342` statt `w500`: rund die Hälfte der Bytes, N-632; wie die Wochenkarte).
 */
export function kachelCover(url: string | undefined): { src?: string; srcSet?: string; sizes?: string } {
  return coverBild(url, 262, KACHEL_SIZES, KACHEL_DICHTE)
}

/**
 * **Welche Kachelbilder der Datenbank sofort laden, welche warten** (N-632, 19.12.2026).
 *
 * Lighthouse (Lantern) rechnet dem LCP-Bild alles an, was vor ihm angefragt wurde. In der Datenbank fragte der Browser mit `loading="lazy"` rund 15 Kachelbilder
 * auf einmal an (Handy: bis 1250 px unter dem Sichtfeld, je rund 100 KB), CI 19.12.: Seite „Titel“ 1797 KB davor, LCP 7474 ms. Jetzt:
 *  - die ersten `KACHEL_BILD_HOCH` Kacheln laden sofort und mit hohem Vorrang (das LCP-Bild ist eine davon),
 *  - die Kacheln bis `KACHEL_BILD_FRUEH` (erster Bildschirm am Handy) laden wie bisher nativ,
 *  - alle weiteren bekommen ihre Quelle erst, wenn die ersten Bilder da sind (`bilderFreigeben`, spätestens nach `KACHEL_BILD_FRIST_MS`).
 *
 * Startet die Seite aus der Kopfdatei (28.12.2026), kommen die frühen nacheinander (`fruehe`, `components/kachel-bild.tsx`): das erste schon im Kopf der Seite, nach ihm
 * das zweite, dann der Rest. Zwei auf einmal nahmen dem Start-Bündel am Handy die Leitung weg, alle Karten standen 0,2 s später da.
 */
export const KACHEL_BILD_HOCH = 2
export const KACHEL_BILD_FRUEH = 6
export const KACHEL_BILD_FRIST_MS = 3000

export interface KachelBildPlan {
  /** Hoher Vorrang nur für die ersten Kacheln, sonst keine Angabe. */
  fetchPriority: 'high' | undefined
  loading: 'eager' | 'lazy'
  /** `false`: das Bild bekommt noch keine Quelle (erst nach `bilderFreigeben`). */
  mitQuelle: boolean
  /** Eine frühe Kachel, die noch nicht dran ist: Ohne Quelle meldet der Browser sie als geladen, `bildFertig` nicht. */
  wartet: boolean
}

/** Der Plan für die Kachel an Stelle `index` der Liste (ab 0); ohne Angabe (andere Aufrufer) gilt das alte Verhalten: lazy, mit Quelle. */
export function kachelBildPlan(index: number | undefined, bilderFrei: boolean, fruehe = KACHEL_BILD_FRUEH): KachelBildPlan {
  if (index === undefined) return { fetchPriority: undefined, loading: 'lazy', mitQuelle: true, wartet: false }
  const mitQuelle = index < fruehe || bilderFrei
  const wartet = !mitQuelle && index < KACHEL_BILD_FRUEH
  if (index < KACHEL_BILD_HOCH) return { fetchPriority: 'high', loading: 'eager', mitQuelle, wartet }
  return { fetchPriority: undefined, loading: 'lazy', mitQuelle, wartet }
}

/** Das Merkmal, an dem das Cover-`<img>` einer Kachel im Raster zu finden ist (`KartenCover` setzt es). */
export const KACHEL_BILD_WAHL = 'img[data-kachel-bild]'

/** Die frühen Cover-Bilder (die ersten `KACHEL_BILD_FRUEH`, in Reihenfolge) im Raster `wurzel`; ohne Raster keine. */
export function fruehBilder(wurzel: { querySelectorAll(wahl: string): ArrayLike<unknown> } | null): Bild[] {
  return wurzel ? (Array.from(wurzel.querySelectorAll(KACHEL_BILD_WAHL)) as Bild[]).slice(0, KACHEL_BILD_FRUEH) : []
}

export const KACHEL_BILD_PRUEFUNG_MS = 200

/** Die Zeitgeber, die `beobachteFruehBilder` braucht (ein Test reicht eigene hinein). */
export interface BildUhr {
  setInterval: (f: () => void, ms: number) => unknown
  clearInterval: (h: unknown) => void
  jetzt: () => number
}

const ECHTE_UHR: BildUhr = { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>), jetzt: () => Date.now() }

/**
 * Prüft alle `KACHEL_BILD_PRUEFUNG_MS`, ob die frühen Cover im Raster fertig sind (oder die Frist um ist), und ruft dann einmal `frei`; danach läuft kein Zeitgeber mehr.
 * `gezeichnet`: erst eine Prüfung später. Fertig geladen heißt noch nicht gezeichnet, und was in dieser Lücke anfragt, zählt gegen das größte Bild.
 * Gibt die Aufräumfunktion zurück (hält den Zeitgeber an, ruft `frei` nicht mehr).
 */
export function beobachteFruehBilder(raster: () => Parameters<typeof fruehBilder>[0], frei: () => void, uhr: BildUhr = ECHTE_UHR, gezeichnet = false): () => void {
  const begonnen = uhr.jetzt()
  let warte = gezeichnet
  const takt = uhr.setInterval(() => {
    if (!bilderFreigeben(fruehBilder(raster()), uhr.jetzt() - begonnen)) return
    if (warte) return void (warte = false)
    uhr.clearInterval(takt)
    frei()
  }, KACHEL_BILD_PRUEFUNG_MS)
  return () => uhr.clearInterval(takt)
}

/** Ob die späten Kacheln ihre Quelle bekommen: Die frühen Bilder sind geladen (oder gescheitert), oder die Frist ist um. Ohne frühe Bilder gilt nur die Frist. */
export function bilderFreigeben(fruehe: readonly Bild[], vergangenMs: number, fristMs = KACHEL_BILD_FRIST_MS): boolean {
  if (vergangenMs >= fristMs) return true
  return fruehe.length > 0 && fruehe.every(bildFertig)
}
