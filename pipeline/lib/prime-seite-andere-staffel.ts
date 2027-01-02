/**
 * **Eine Prime-Seite, die nach ihrer Folgenzahl eine andere Staffel der Reihe ist** (25.12.2026). Amazon hat eine Staffelauswahl:
 * Wer auf der Seite wechselt, behält die aufgerufene Adresse, und die Meldung landet am Titel dieser Adresse (Encouragement of
 * Climb: die 24er- und die 13er-Staffel standen an den 2 Specials; Tougen Anki: Staffel 1 an der Fortsetzung). Amazons
 * Staffelnummer ist zudem nicht unsere: Monster Rancher führt Amazon in drei Staffeln, wir in zwei Titeln.
 *
 * Dieselbe Seite an zwei Titeln ist allein kein Fehler. Gemeldet wird nur, wenn die gemessene Folgenzahl nicht zum Titel passt
 * (auch nicht als Teil seiner Seiten) und eine andere Staffel sie erklärt:
 * - die Seite steht auch an einem Titel der Reihe, dessen Folgenzahl sie allein oder mit seinen übrigen Seiten trifft, oder
 * - die Seite hat mehr Folgen als der Titel, und ein Titel der Reihe hat genau so viele.
 * Seiten, die nur ein Beleg oder eine Meldung am Titel führt, und den Vergleich über die Ausgabe (gti) liest `prime-ausgabe-falscher-titel.ts`.
 * Eine Sammelseite (Folgen = Summe ihrer Titel) ist kein Fund.
 */
import { bestandWarnzeile } from './bestand-warnzeile.ts'
import { notizSeiteVon } from './handbeleg-notizseite.ts'

/** Abweichung bis hierhin sind OVAs und Specials, die Amazon mit in die Staffel legt. */
export const SPIEL = 2

export interface SeitenTitel {
  id: number
  franchiseId?: number
  episodes?: number
  streams?: { platform: string; url: string; seite?: string }[]
}

/** Ein Block aus `data/dub-confirmed.yaml`, unverschmolzen: Beim Verschmelzen je Adresse gewinnt eine Notiz, die anderen gingen verloren. */
export interface SeitenBeleg {
  anilistId?: number
  url?: string
  note?: string
  checkedAt?: string
  dub?: boolean
  available?: boolean
}

export interface FalscheStaffel {
  id: number
  seite: string
  folgen: number
  titelFolgen: number
  gehoertEher: number
}

export interface GeteilteSeite {
  seite: string
  folgen: number
  widerspricht: number[]
  halter: number[]
}

const asinAus = (u: string | undefined): string | undefined =>
  /^[A-Z0-9]{10}$/.test(u ?? '') ? u : /\/(?:dp|detail)\/([A-Z0-9]{10,26})(?![A-Z0-9])/.exec(u ?? '')?.[1]

export const seiteDesBelegs = (b: SeitenBeleg): string | undefined => notizSeiteVon(b.note) ?? asinAus(b.url)

/** Gemessene Folgenzahl je Amazon-Seite; die jüngste Messung zählt. */
export function folgenJeSeite(belege: readonly SeitenBeleg[]): Map<string, number> {
  const je = new Map<string, { am: string; n: number }>()
  for (const b of belege) {
    const seite = seiteDesBelegs(b)
    const n = Number(/: alle (\d+) Folgen? geprüft/.exec(b.note ?? '')?.[1])
    const am = String(b.checkedAt ?? '')
    if (seite && n && am >= (je.get(seite)?.am ?? '')) je.set(seite, { am, n })
  }
  return new Map([...je].map(([s, w]) => [s, w.n]))
}

/** Die Seiten, die ein Titel als Prime-Weg zeigt. */
export const gezeigteSeiten = (t: SeitenTitel): string[] => [
  ...new Set((t.streams ?? []).filter((s) => s.platform === 'primevideo').flatMap((s) => asinAus(s.seite) ?? asinAus(s.url) ?? [])),
]

interface Lage {
  reihen: Map<number, SeitenTitel[]>
  halter: Map<string, SeitenTitel[]>
  /** Gezeigte und laut Belegen gemessene Seiten je Titel: die zweite Hälfte einer Staffel hat oft keinen eigenen Weg. */
  seiten: Map<number, Set<string>>
  folgen: Map<string, number>
}

function lageVon(titles: readonly SeitenTitel[], belege: readonly SeitenBeleg[]): Lage {
  const reihen = new Map<number, SeitenTitel[]>()
  const halter = new Map<string, SeitenTitel[]>()
  const seiten = new Map<number, Set<string>>()
  const merke = (id: number, s: string): unknown => seiten.set(id, (seiten.get(id) ?? new Set()).add(s))
  for (const b of belege) {
    const seite = seiteDesBelegs(b)
    if (b.anilistId && seite) merke(b.anilistId, seite)
  }
  for (const t of titles) {
    if (t.franchiseId) reihen.set(t.franchiseId, [...(reihen.get(t.franchiseId) ?? []), t])
    for (const s of gezeigteSeiten(t)) {
      halter.set(s, [...(halter.get(s) ?? []), t])
      merke(t.id, s)
    }
  }
  return { reihen, halter, seiten, folgen: folgenJeSeite(belege) }
}

/** Macht die Seite zusammen mit den übrigen Seiten von `t` seine Folgenzahl voll? Geteilte Seiten zählen dabei nicht mit. */
function teilVon(t: SeitenTitel, seite: string, lage: Lage): boolean {
  const eigene = [...(lage.seiten.get(t.id) ?? [])].filter((s) => s !== seite && (lage.halter.get(s)?.length ?? 1) === 1)
  return eigene.length > 0 && lage.folgen.get(seite)! + eigene.reduce((a, s) => a + (lage.folgen.get(s) ?? 0), 0) === t.episodes
}

/** Passt die gemessene Folgenzahl nicht zum Titel: weder allein, noch als Teil, noch als Sammelseite ihrer Halter? */
function widerspricht(t: SeitenTitel, seite: string, lage: Lage): boolean {
  const n = lage.folgen.get(seite)
  if (!n || !t.episodes || Math.abs(n - t.episodes) <= SPIEL) return false
  const halter = lage.halter.get(seite)!
  if (halter.length > 1 && Math.abs(halter.reduce((a, h) => a + (h.episodes ?? 0), 0) - n) <= SPIEL) return false
  return !teilVon(t, seite, lage)
}

function fund(t: SeitenTitel, seite: string, lage: Lage): number | undefined {
  if (!widerspricht(t, seite, lage)) return undefined
  const n = lage.folgen.get(seite)!
  const reihe = (lage.reihen.get(t.franchiseId ?? -1) ?? []).filter((u) => u.id !== t.id)
  const geteilt = reihe.find((u) => lage.halter.get(seite)!.includes(u) && (u.episodes === n || teilVon(u, seite, lage)))
  if (geteilt) return geteilt.id
  /* Ergibt ein zweiter Titel der Reihe mit diesem zusammen genau die Folgenzahl, deckt die Seite beide ab (Haikyu!! To the Top: 25 = 13 + 12). */
  if (reihe.some((u) => t.episodes! + (u.episodes ?? 0) === n)) return undefined
  return n > t.episodes! + SPIEL ? reihe.find((u) => u.episodes === n)?.id : undefined
}

export function findeFalscheStaffel(titles: readonly SeitenTitel[], belege: readonly SeitenBeleg[]): FalscheStaffel[] {
  const lage = lageVon(titles, belege)
  return titles.flatMap((t) =>
    gezeigteSeiten(t).flatMap((seite) => {
      const gehoertEher = fund(t, seite, lage)
      return gehoertEher === undefined ? [] : [{ id: t.id, seite, folgen: lage.folgen.get(seite)!, titelFolgen: t.episodes!, gehoertEher }]
    }),
  )
}

/** Seiten, die zwei oder mehr Titel einer Reihe zeigen und an mindestens einem nach der Folgenzahl widersprechen. */
export function geteilteMitWiderspruch(titles: readonly SeitenTitel[], belege: readonly SeitenBeleg[]): GeteilteSeite[] {
  const lage = lageVon(titles, belege)
  return [...lage.halter].flatMap(([seite, halter]) => {
    if (new Set(halter.map((h) => h.franchiseId)).size === halter.length) return []
    const falsch = halter.filter((t) => widerspricht(t, seite, lage)).map((t) => t.id)
    return falsch.length ? [{ seite, folgen: lage.folgen.get(seite)!, widerspricht: falsch, halter: halter.map((h) => h.id) }] : []
  })
}

/** Die Hinweiszeile für den Bestandsbau, jedes Paar einmal. Nur Warnung: Die Folgenzahl ist ein Verdacht, kein Beweis, und ein Fund soll nichts anhalten. */
export function warnungFalscheStaffel(alle: readonly FalscheStaffel[]): string | undefined {
  const funde = [...new Map(alle.map((f) => [`${f.id} ${f.seite}`, f])).values()]
  if (!funde.length) return undefined
  const seiten = funde.map((f) => `${f.id} ${f.seite} (${f.folgen} Folgen, Titel ${f.titelFolgen}, eher ${f.gehoertEher})`).join('; ')
  const ids = [...new Set(funde.map((f) => f.id))]
  return bestandWarnzeile('Prime-Seiten', `Titel führen vermutlich die Seite eines anderen Titels [${seiten}]`, ids)
}
