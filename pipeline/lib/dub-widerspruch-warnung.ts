import type { Bestand } from '../../tools/daten-detektiv/laden.ts'
import { dubGegenZweitquelle } from '../../tools/daten-detektiv/regeln-quellen.ts'

/** Wie viele Wege die Warnzeile nennt; die ganze Liste steht jeweils im Ergebnis. */
export const WARNUNG_WEGE = 5

export interface DubWiderspruchStand {
  /** Wege mit `dub: true` und mindestens einer Zweitquelle (der Nenner der Regel DD-12). */
  geprueft: number
  /** Schlüssel `titelId|plattform` der Wege, die eine gemessene Zweitquelle widerlegt, in Reihenfolge des Bestands. */
  wege: string[]
  /** `⚠ WARNUNG …`-Zeile für `tools/commit-data.sh`; leer ohne Treffer. */
  zeile: string
}

/**
 * Regel DD-12 des Daten-Detektivs (`dubGegenZweitquelle`) am gebauten Bestand: ein Weg trägt „DE ✓“ (`dub: true`), aber MotN (ganze Staffel)
 * oder der Crunchyroll-Katalog sagt „kein Deutsch“, und kein Handbeleg und kein gemessenes Urteil steht darüber. Der Besucher sähe „DE ✓“ an einem
 * Weg ohne deutschen Ton. Nur eine Warnung (Sicherheit der Regel 0,5): die Zweitquellen irren oft, darum stellt sie keinen Titel zurück.
 */
export function dubWiderspruchStand(b: Bestand): DubWiderspruchStand {
  const regel = dubGegenZweitquelle(b)
  const wege = regel.treffer.map((t) => t.schluessel)
  const genannt = wege.slice(0, WARNUNG_WEGE).join(', ')
  const zeile = wege.length ? `⚠ WARNUNG Weg „deutsch“ gegen Zweitquelle: ${wege.length} von ${regel.geprueft} geprüften Wegen mit „DE ✓“, die MotN oder der CR-Katalog als „kein Deutsch“ führt (${genannt}${wege.length > WARNUNG_WEGE ? ', …' : ''}) — DD-12, Liste: npm run detektiv -- --nur DD-12` : ''
  return { geprueft: regel.geprueft, wege, zeile }
}

/** Die Ausgabezeilen des Prüfskripts: Ergebniszeile, ohne Treffer keine Warnzeile; die Schlusszeile „VERSTÖSSE: 0“ druckt das Skript selbst (Exit immer 0). */
export function dubWiderspruchZeilen(b: Bestand): string[] {
  const stand = dubWiderspruchStand(b)
  return [`Weg „deutsch“ gegen Zweitquelle (${stand.geprueft} Wege geprüft): ${stand.wege.length}`, ...(stand.zeile ? [`  ${stand.zeile}`] : [])]
}
