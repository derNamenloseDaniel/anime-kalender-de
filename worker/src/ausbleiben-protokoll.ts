/**
 * **Fall-Protokoll in R2** (`ausbleiben/protokoll.jsonl`, Bucket `BELEGE`): hängt die abgeschlossenen Fälle des Messers an
 * (Regeln und Zeilenformat: `shared/ausbleiben-protokoll.ts`). Geschrieben wird nur, wenn es einen neuen Fall gibt (die meisten
 * Takte haben keinen); dann ein Lesen und ein Schreiben. Ein Fehler hier bricht den Messer nie ab: er wird geloggt und gezählt,
 * die Fälle bleiben im Stand ungekennzeichnet und kommen beim nächsten Takt erneut dran.
 */
import { anhaengen, neueFaelle, type Fall } from '../../shared/ausbleiben-protokoll.ts'
import type { ZielStand } from '../../shared/ausbleiben-messen.ts'
import { fehlerLog } from './werte.ts'

export const PROTOKOLL_SCHLUESSEL = 'ausbleiben/protokoll.jsonl'

interface Ablage {
  get(key: string): Promise<{ text(): Promise<string> } | null>
  put(key: string, value: string, options?: unknown): Promise<unknown>
}

/** Ergebnis eines Takts: wie viele Fälle neu im Protokoll stehen, und ob das Schreiben scheiterte. */
export interface ProtokollErgebnis {
  neu: number
  fehler: boolean
}

/** Hängt die Fälle an; bei Erfolg ist jeder von ihnen (auch ein schon vorhandener) im Protokoll. */
async function schreibe(belege: Ablage, faelle: Fall[]): Promise<number> {
  const alt = await belege.get(PROTOKOLL_SCHLUESSEL)
  const { text, neu } = anhaengen(alt ? await alt.text() : '', faelle)
  if (neu > 0) await belege.put(PROTOKOLL_SCHLUESSEL, text, { httpMetadata: { contentType: 'application/x-ndjson' } })
  return neu
}

/**
 * Protokolliert die abgeschlossenen Fälle des Standes und kennzeichnet sie dort (`protokolliert`). Ohne neuen Fall: kein R2-Zugriff.
 * Scheitert das Schreiben, bleibt der Stand unverändert (kein Kennzeichen), der Fehler wird geloggt.
 */
export async function protokolliere(belege: Ablage, stand: Record<string, ZielStand>, jetztMs: number): Promise<ProtokollErgebnis> {
  const faelle = neueFaelle(stand, jetztMs)
  if (faelle.length === 0) return { neu: 0, fehler: false }
  try {
    const neu = await schreibe(belege, faelle)
    for (const f of faelle) stand[f.k] = { ...stand[f.k], protokolliert: true }
    return { neu, fehler: false }
  } catch (err) {
    fehlerLog('[ausbleiben] Protokoll nicht geschrieben', err)
    return { neu: 0, fehler: true }
  }
}
