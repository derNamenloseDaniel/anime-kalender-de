/**
 * **Das Fall-Protokoll des Messers** (reine Rechnung, ohne Netz und Uhr): Der Stand des Messers (`ausbleiben/stand.json`) behält
 * einen Termin nur etwa drei Tage. Damit die Fälle für die Entscheidung über Zweitlesung und Takt-Lücke (~20 Fälle über Wochen)
 * nicht verloren gehen, wird jeder abgeschlossene Fall als eine JSON-Zeile an `ausbleiben/protokoll.jsonl` gehängt
 * (`worker/src/ausbleiben-protokoll.ts`). Ein Fall ist abgeschlossen, wenn er
 * - **erschienen** ist (erste Sichtung von `de-DE`; danach liest der Messer nicht mehr), oder
 * - **über das Lesefenster hinaus** ist (Termin älter als `FAELLIG_HOECHSTENS_MS`, der Messer liest ihn nicht mehr): Zustand
 *   `ausgeblieben`, `offen` (nur Lesungen vor Termin + 26 min) oder `unbekannt` (nie eine Auskunft).
 * Ein Fall ohne eine einzige Lesung (nur der Slot-Wechsel eines schon gesehenen Termins) ist kein Messfall und kommt nicht hinein.
 */
import { urteil, type Urteil, type ZielStand } from './ausbleiben-messen.ts'
import { FAELLIG_HOECHSTENS_MS } from './termin-zustand.ts'

/** So viele Zeilen behält das Protokoll höchstens (die ältesten fallen zuerst heraus): rund 2000 × 230 Byte ≈ 460 kB. */
export const PROTOKOLL_ZEILEN_MAX = 2000

/** Eine Zeile des Protokolls; Zeiten in Sekunden gegen den Slot, ISO-Zeiten in UTC. */
export interface Fall {
  /** Schlüssel des Standes: `<Serie>:<Folge>:<Datum>`. */
  k: string
  /** Release-Schlüssel (`cr-GT…`), daraus lässt sich der Titel in `events.json` finden. */
  slug: string
  folge: number
  slot: string
  zustand: Urteil
  /** Sekunden von Slot bis erster Sichtung von `de-DE` (Obergrenze, die erste Lesung kann sie schon vorgefunden haben); sonst `null`. */
  verzugS: number | null
  /** Sekunden von Slot bis zur ersten Lesung. */
  ersteLesungS: number
  lesungen: number
  /** Zeit des Anhängens. */
  am: string
}

const sekunden = (ms: number): number => Math.round(ms / 1000)

/** Die Protokollzeile zu einem Stand, oder `null`, wenn der Fall noch läuft, schon im Protokoll steht oder nie gelesen wurde. */
export function abgeschlossenerFall(schluessel: string, stand: ZielStand, jetztMs: number): Fall | null {
  if (stand.protokolliert || !stand.lesungen || stand.ersteLesung === undefined) return null
  const gesehen = stand.gesehenAm !== undefined
  if (!gesehen && jetztMs - stand.slotMs <= FAELLIG_HOECHSTENS_MS) return null
  const [serie = '', folge = ''] = schluessel.split(':')
  return {
    k: schluessel,
    slug: `cr-${serie}`,
    folge: Number(folge),
    slot: new Date(stand.slotMs).toISOString(),
    zustand: urteil(stand),
    verzugS: gesehen ? sekunden((stand.gesehenAm as number) - stand.slotMs) : null,
    ersteLesungS: sekunden(stand.ersteLesung - stand.slotMs),
    lesungen: stand.lesungen,
    am: new Date(jetztMs).toISOString(),
  }
}

/** Alle abgeschlossenen, noch nicht protokollierten Fälle des Standes. */
export function neueFaelle(stand: Record<string, ZielStand>, jetztMs: number): Fall[] {
  const faelle: Fall[] = []
  for (const [k, s] of Object.entries(stand)) {
    const fall = abgeschlossenerFall(k, s, jetztMs)
    if (fall) faelle.push(fall)
  }
  return faelle
}

const faelleVon = (text: string): Fall[] => {
  const faelle: Fall[] = []
  for (const zeile of text.split('\n')) {
    if (!zeile) continue
    try {
      faelle.push(JSON.parse(zeile) as Fall)
    } catch {
      // eine beschädigte Zeile geht nicht weiter; der Rest bleibt
    }
  }
  return faelle
}

/**
 * Der neue Protokolltext: die alten Zeilen, dann die neuen Fälle, die noch nicht darin stehen (gleicher Schlüssel und Slot ist
 * derselbe Fall, so bleibt es auch nach einem verlorenen Stand-Schreiben bei einer Zeile); höchstens `PROTOKOLL_ZEILEN_MAX`
 * Zeilen, die jüngsten bleiben. `neu` zählt die tatsächlich hinzugekommenen Fälle.
 */
export function anhaengen(alterText: string, faelle: Fall[]): { text: string; neu: number } {
  const alt = faelleVon(alterText)
  const bekannt = new Set(alt.map((f) => `${f.k}@${f.slot}`))
  const dazu = faelle.filter((f) => !bekannt.has(`${f.k}@${f.slot}`))
  const alle = [...alt, ...dazu].slice(-PROTOKOLL_ZEILEN_MAX)
  return { text: alle.map((f) => JSON.stringify(f)).join('\n') + '\n', neu: dazu.length }
}
