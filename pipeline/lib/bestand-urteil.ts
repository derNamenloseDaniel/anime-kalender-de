/**
 * Beurteilte Rückgänge: Die Urteils-Wache (`daniel-zum-abarbeiten/00-wache-auswertung.md`) hat einen Befund der Delta-Wache geprüft und
 * als gewollt eingestuft (12.12.2026: „30 Termine weniger“, PR 6589). Die Delta-Wache hielt ihn trotzdem 24 Stunden rot, weil sie nur
 * „später ausgeglichen“ und `zuAk` als Erklärung kannte (Läufe 48906303032, 48985950745).
 *
 * Maschinenlesbar ist nur eine Zeile am Zeilenanfang, je Befund eine:
 *   Urteil: gewollt · Bestandsstand <Lauf-ID des Bestandsbaus> · <Befundtext der Wache wörtlich>
 * Die Lauf-ID ist `laufId` der Historie-Zeile (`data/bestand-historie.jsonl`); der Befundtext steht in deren `auffaellig`.
 * Erklärt wird nur genau diese Zeile und genau dieser Text: ein anderer Bestandsstand oder ein anderer Befund derselben Zeile bleibt rot.
 */
import type { Ereignis } from './bestand-pendel.ts'

export interface Beurteilung {
  laufId: string
  text: string
}

const ZEILE = /^Urteil: gewollt · Bestandsstand (\d+) · (\S.*?)\s*$/gm

/** Die Urteil-Zeilen des Auswertungstextes; alles andere im Text (Fließtext, andere Urteile) zählt nicht. */
export function beurteilungenAusText(text: string): Beurteilung[] {
  return [...text.matchAll(ZEILE)].map((m) => ({ laufId: m[1]!, text: m[2]! }))
}

/** Verschiebt beurteilte Befunde einer Zeile von `auffaellig` nach `erklaert`; Pendeln und netto gerechnete Zeilen (anderer Bezugsstand) bleiben unberührt. */
export function mitBeurteilung(e: Ereignis, urteile: Beurteilung[]): Ereignis {
  if (e.art !== 'zeile' || e.netto) return e
  const laufId = e.zeile.laufId
  if (typeof laufId !== 'string') return e
  const gedeckt = e.auffaellig.filter((a) => urteile.some((u) => u.laufId === laufId && u.text === a))
  if (!gedeckt.length) return e
  const erklaert = gedeckt.map((a) => `als gewollt beurteilt (Wache-Urteil, Bestandsstand ${laufId}): ${a}`)
  return { ...e, auffaellig: e.auffaellig.filter((a) => !gedeckt.includes(a)), erklaert: [...e.erklaert, ...erklaert] }
}
