/**
 * Zusicherung: **`addDays` in `shared/time.ts` liefert für jede Eingabe dasselbe wie die alte Fassung** (N-620, 19.12.2026).
 * `addDays` läuft beim Start der Kalender-Seite rund 15.800-mal; die schnellere Bauweise darf nichts ändern: Monats- und Jahreswechsel,
 * Schaltjahre (2100 keines), negative und große Schritte, Überlauf (`2026-02-31`), Jahre unter 100 (Date.UTC macht daraus 19xx),
 * Jahr 10000 und ungültige Eingaben (`NaN-NaN-NaN`). Die Soll-Werte der Grenzfälle sind eigene Literale; dazu der Vergleich gegen
 * eine Kopie der alten Fassung über alle Tage 1970–2100 mal viele Schritte. Läuft in `check:logic`, liest keine Daten, keine Uhr.
 */
import { addDays } from '../shared/time.ts'

/** Kopie der alten Fassung (vor N-620); nur der Vergleich nutzt sie. */
function alt(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const t = Date.UTC(y, m - 1, d) + days * 86400000
  const dt = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`
}

const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (ist !== soll) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* Grenzfälle mit Soll-Werten als Literalen: [Eingabe, Tage, Soll]. */
const faelle: Array<[string, number, string]> = [
  ['2026-12-19', 0, '2026-12-19'],
  ['2026-12-19', 1, '2026-12-20'],
  ['2026-12-19', -1, '2026-12-18'],
  ['2026-12-19', 7, '2026-12-26'],
  ['2026-12-19', 12, '2026-12-31'],
  ['2026-12-19', 13, '2027-01-01'],
  ['2026-12-31', 1, '2027-01-01'],
  ['2027-01-01', -1, '2026-12-31'],
  ['2026-01-01', -1, '2025-12-31'],
  ['2026-02-28', 1, '2026-03-01'],
  ['2026-03-01', -1, '2026-02-28'],
  ['2028-02-28', 1, '2028-02-29'],
  ['2028-02-29', 1, '2028-03-01'],
  ['2028-03-01', -1, '2028-02-29'],
  ['2028-02-29', 365, '2029-02-28'],
  ['2000-02-28', 1, '2000-02-29'],
  ['2100-02-28', 1, '2100-03-01'],
  ['2026-04-30', 1, '2026-05-01'],
  ['2026-05-01', -1, '2026-04-30'],
  ['2026-01-31', 30, '2026-03-02'],
  ['2026-12-19', 365, '2027-12-19'],
  ['2026-12-19', -365, '2025-12-19'],
  ['2026-12-19', 36500, '2126-11-25'],
  ['2026-12-19', -400, '2025-11-14'],
  ['1970-01-01', -1, '1969-12-31'],
  /* Überlauf des Tages oder Monats rechnet Date.UTC weiter. */
  ['2026-02-31', 0, '2026-03-03'],
  ['2026-02-30', 1, '2026-03-03'],
  ['2026-04-31', 0, '2026-05-01'],
  ['2026-13-01', 0, '2027-01-01'],
  ['2026-00-10', 0, '2025-12-10'],
  ['2026-12-00', 0, '2026-11-30'],
  ['2026-06-00', 1, '2026-06-01'],
  /* Jahre unter 100 macht Date.UTC zu 19xx; Jahre ab 100 ohne Auffüllen. */
  ['0050-01-01', 0, '1950-01-01'],
  ['0099-12-31', 1, '2000-01-01'],
  ['0100-01-01', 0, '100-01-01'],
  ['0999-12-31', 1, '1000-01-01'],
  ['1000-01-01', -1, '999-12-31'],
  ['9999-12-31', 1, '10000-01-01'],
  /* Nicht ganze Schritte: die Uhrzeit läuft im Date mit, der Tag bleibt abgerundet. */
  ['2026-12-19', 0.5, '2026-12-19'],
  ['2026-12-19', 1.5, '2026-12-20'],
  ['2026-12-19', -0.5, '2026-12-18'],
  ['2026-12-19', -0, '2026-12-19'],
  /* Ungültiges bleibt NaN. */
  ['2026-12-19', Number.NaN, 'NaN-NaN-NaN'],
  ['2026-12-19', Number.POSITIVE_INFINITY, 'NaN-NaN-NaN'],
  ['2026-12-19', 1e15, 'NaN-NaN-NaN'],
  ['', 1, 'NaN-NaN-NaN'],
  ['abc', 1, 'NaN-NaN-NaN'],
  ['2026-12-19T10:00', 1, 'NaN-NaN-NaN'],
  ['2026-12', 1, 'NaN-NaN-NaN'],
  ['2026-1x-19', 1, 'NaN-NaN-NaN'],
  ['xxxx-12-19', 1, 'NaN-NaN-NaN'],
  /* Kurzformen und Whitespace, wie Number sie liest. */
  ['2026-1-5', 1, '2026-01-06'],
  ['2026-12-19 ', 1, '2026-12-20'],
  [' 2026-12-19', 1, '2026-12-20'],
  ['2026-+1-05', 0, '2026-01-05'],
]
for (const [iso, tage, soll] of faelle) erwarte(`addDays(${JSON.stringify(iso)}, ${tage})`, addDays(iso, tage), soll)

/* Vergleich mit der alten Fassung: jeder Tag 1970–2100 mal ein Schrittsatz (kleine, Monats-, Jahres- und negative Sprünge). */
const schritte: number[] = [-1, 0, 1, 2, 3, 6, 7, 27, 28, 29, 30, 31, 32, -27, -28, -29, -30, -31, -32, 365, 366, -365, -366]
for (let s = -400; s <= 400; s += 37) schritte.push(s)
const iso2 = (n: number) => String(n).padStart(2, '0')
let vergleiche = 0
const abweichungen: string[] = []
for (let t = Date.UTC(1970, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
  const dt = new Date(t)
  const iso = `${dt.getUTCFullYear()}-${iso2(dt.getUTCMonth() + 1)}-${iso2(dt.getUTCDate())}`
  for (const s of schritte) {
    vergleiche++
    const a = alt(iso, s)
    const n = addDays(iso, s)
    if (a !== n && abweichungen.length < 5) abweichungen.push(`${iso} ${s}: ${n} statt ${a}`)
  }
}
erwarte(`Vergleich mit der alten Fassung (${vergleiche} Aufrufe), Abweichungen`, abweichungen.join('; '), '')

/* Ungültige und krumme Eingaben mal Schritte gegen die alte Fassung. */
const krumm = ['', 'abc', '2026-02-31', '2026-13-45', '2026-00-00', '0000-01-01', '0001-01-01', '0099-12-31', '0100-03-01', '0999-01-31', '9999-12-31', '2026-1-5', '2026-12-19x', '+2026-12-19', '-2026-12-19', '2026-12-1', '20261219', '2026/12/19', '2026-12-19 ']
const krummeSchritte = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1e15, -1e15, 0.5, -0.5, 1.5, 0, -0, 1, -1, 31, 100000, -100000]
const krummAb: string[] = []
for (const iso of krumm) for (const s of krummeSchritte) if (alt(iso, s) !== addDays(iso, s)) krummAb.push(`${JSON.stringify(iso)} ${s}`)
erwarte('krumme Eingaben gegen die alte Fassung, Abweichungen', krummAb.join('; '), '')

if (fehler.length > 0) {
  console.error(`FEHLER (${fehler.length} von ${pruefungen}):\n` + fehler.join('\n'))
  process.exit(1)
}
console.log(`check-add-days: ${pruefungen} Prüfungen, ${vergleiche} Vergleiche ok`)
