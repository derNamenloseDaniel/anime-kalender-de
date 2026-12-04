/**
 * Zusicherung: **`utcZeitInBerlin`, `addMonths`, `startOfWeek` (samt `weekdayIndex`), `startOfMonth`, `monthName` und `formatDateLong` in `shared/time.ts` rechnen an den
 * Grenzen richtig** — Sommer-/Winterzeit-Sprung (letzter Sonntag im März/Oktober, Umstellung 01:00 UTC), Tageswechsel,
 * Monatsende (28/29/30/31 Tage, Schaltjahr, 2100 kein Schaltjahr), Jahreswechsel, negative Monate, Wochenstart am Monats-/Jahresrand.
 * Die Soll-Werte sind eigene Literale (Kalender 2026–2028), nicht aus dem Prüfling berechnet. Läuft in `check:logic`.
 * Zweck: `shared/` läuft im Browser und im Bau; ein Fehler dort verschöbe Uhrzeiten in ICS/Kalender und Wochenansicht.
 */
import { addMonths, formatDateLong, monthName, startOfMonth, startOfWeek, utcZeitInBerlin, weekdayIndex } from '../shared/time.ts'

const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (ist !== soll) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* utcZeitInBerlin: Winterzeit +1, Sommerzeit +2; Umstellung jeweils 01:00 UTC am letzten Sonntag. */
const zeiten: Array<[string, string, string]> = [
  ['2026-01-15', '08:00', '09:00'], // Winter
  ['2026-07-15', '08:00', '10:00'], // Sommer
  ['2026-09-25', '08:00', '10:00'], // Beispiel aus dem Kommentar
  ['2026-11-06', '08:00', '09:00'], // Beispiel aus dem Kommentar
  ['2026-03-28', '08:00', '09:00'], // Vortag der Umstellung: noch Winter
  ['2026-03-29', '00:59', '01:59'], // Sonntag, eine Minute vor der Umstellung
  ['2026-03-29', '01:00', '03:00'], // Umstellung: 02:00 Ortszeit entfällt
  ['2026-03-29', '08:00', '10:00'], // danach Sommer
  ['2026-10-24', '22:30', '00:30'], // Sommer, Tageswechsel: Ortszeit schon am Folgetag
  ['2026-10-25', '00:59', '02:59'], // eine Minute vor der Rückstellung: Sommer
  ['2026-10-25', '01:00', '02:00'], // Rückstellung: Winter
  ['2026-10-25', '08:00', '09:00'], // danach Winter
  ['2026-12-31', '23:30', '00:30'], // Winter, Tageswechsel
  ['2026-06-30', '23:30', '01:30'], // Sommer, Tageswechsel
  ['2027-03-27', '23:59', '00:59'], // 2027: Samstag vor der Umstellung, Winter
  ['2027-03-28', '00:59', '01:59'], // 2027: letzter Sonntag im März
  ['2027-03-28', '01:00', '03:00'],
  ['2027-10-31', '00:59', '02:59'], // 2027: letzter Sonntag im Oktober
  ['2027-10-31', '01:00', '02:00'],
]
for (const [tag, utc, soll] of zeiten) erwarte(`utcZeitInBerlin ${tag} ${utc}`, utcZeitInBerlin(tag, utc), soll)

/* addMonths: [Start, Monate, Soll]. Der Tag wird auf das Monatsende des Zielmonats gekappt. */
const monate: Array<[string, number, string]> = [
  ['2026-01-15', 1, '2026-02-15'],
  ['2026-01-31', 1, '2026-02-28'], // kein Schaltjahr
  ['2028-01-31', 1, '2028-02-29'], // Schaltjahr
  ['2100-01-31', 1, '2100-02-28'], // 2100 ist kein Schaltjahr
  ['2000-01-31', 1, '2000-02-29'], // 2000 ist ein Schaltjahr
  ['2026-03-31', 1, '2026-04-30'], // 30-Tage-Monat
  ['2026-12-15', 1, '2027-01-15'], // Jahreswechsel vorwärts
  ['2026-01-15', -1, '2025-12-15'], // Jahreswechsel rückwärts
  ['2026-03-31', -1, '2026-02-28'],
  ['2026-05-31', 0, '2026-05-31'], // null Monate: unverändert
  ['2026-03-31', 12, '2027-03-31'],
  ['2024-02-29', 12, '2025-02-28'], // Schalttag ein Jahr weiter
  ['2024-02-29', 48, '2028-02-29'],
  ['2026-01-31', -13, '2024-12-31'],
  ['2026-12-31', 25, '2029-01-31'],
  ['2026-10-31', 1, '2026-11-30'],
]
for (const [start, n, soll] of monate) erwarte(`addMonths ${start} ${n >= 0 ? '+' : ''}${n}`, addMonths(start, n), soll)

/* weekdayIndex (0 = Montag … 6 = Sonntag) und startOfWeek (Montag der Woche). */
const wochen: Array<[string, number, string]> = [
  ['2026-11-30', 0, '2026-11-30'], // Montag
  ['2026-12-04', 4, '2026-11-30'], // Freitag
  ['2026-12-06', 6, '2026-11-30'], // Sonntag gehört zur Woche davor
  ['2026-12-07', 0, '2026-12-07'], // nächster Montag
  ['2027-01-01', 4, '2026-12-28'], // Jahreswechsel
  ['2026-03-01', 6, '2026-02-23'], // Monatsrand
  ['2028-03-01', 2, '2028-02-28'], // Schaltjahr: Montag ist der 28.
  ['2026-03-29', 6, '2026-03-23'], // Sommerzeit-Umstellung (Sonntag)
  ['2026-03-30', 0, '2026-03-30'],
  ['2026-10-25', 6, '2026-10-19'], // Rückstellung (Sonntag)
]
for (const [tag, index, montag] of wochen) {
  erwarte(`weekdayIndex ${tag}`, weekdayIndex(tag), index)
  erwarte(`startOfWeek ${tag}`, startOfWeek(tag), montag)
}

/* startOfMonth: Monatserster, Monatsende, Schaltjahr, Jahreswechsel; reine Textrechnung, keine Zeitzone. */
const monatsanfaenge: Array<[string, string]> = [
  ['2026-12-04', '2026-12-01'],
  ['2026-12-01', '2026-12-01'], // schon der Erste
  ['2026-12-31', '2026-12-01'], // Monatsende, Jahreswechsel
  ['2027-01-01', '2027-01-01'],
  ['2028-02-29', '2028-02-01'], // Schalttag
  ['2026-02-28', '2026-02-01'],
  ['2026-09-30', '2026-09-01'],
  ['2026-08', '2026-08-01'], // monatsgenau
]
for (const [tag, soll] of monatsanfaenge) erwarte(`startOfMonth ${tag}`, startOfMonth(tag), soll)

/* monthName: alle zwölf Monate (Index 0 = Januar), ungültiger Index liefert undefined. */
const monatsnamen = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
monatsnamen.forEach((name, i) => erwarte(`monthName ${i}`, monthName(i), name))
for (const ungueltig of [-1, 12, 13, 1.5]) erwarte(`monthName ${ungueltig}`, monthName(ungueltig), undefined)

/* formatDateLong: Tage ohne führende Null, Monatsname ausgeschrieben, Jahr vierstellig. */
const langdaten: Array<[string, string]> = [
  ['2026-08-13', '13. August 2026'], // Beispiel aus dem Kommentar
  ['2026-08-01', '1. August 2026'], // einstellig, führende Null entfällt
  ['2026-12-31', '31. Dezember 2026'], // Monatsende, Index 11
  ['2027-01-01', '1. Januar 2027'], // Jahreswechsel, Index 0
  ['2028-02-29', '29. Februar 2028'], // Schalttag
  ['2026-03-09', '9. März 2026'], // Umlaut
  ['2026-10-10', '10. Oktober 2026'], // zweistellig, Tag gleich Monat
]
for (const [tag, soll] of langdaten) erwarte(`formatDateLong ${tag}`, formatDateLong(tag), soll)

if (fehler.length) {
  console.error(`check-time-berlin: ${fehler.length} von ${pruefungen} Prüfungen fehlgeschlagen`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(`check-time-berlin: ${pruefungen} Prüfungen ok`)
