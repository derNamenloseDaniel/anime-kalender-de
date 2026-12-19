/**
 * Zusicherung: **`utcZeitInBerlin`, `addMonths`, `startOfWeek` (samt `weekdayIndex`), `startOfMonth`, `monthName` und `formatDateLong` in `shared/time.ts` rechnen an den
 * Grenzen richtig** — Sommer-/Winterzeit-Sprung (letzter Sonntag im März/Oktober, Umstellung 01:00 UTC), Tageswechsel,
 * Monatsende (28/29/30/31 Tage, Schaltjahr, 2100 kein Schaltjahr), Jahreswechsel, negative Monate, Wochenstart am Monats-/Jahresrand.
 * Die Soll-Werte sind eigene Literale (Kalender 2026–2028), nicht aus dem Prüfling berechnet. Läuft in `check:logic`.
 * Zweck: `shared/` läuft im Browser und im Bau; ein Fehler dort verschöbe Uhrzeiten in ICS/Kalender und Wochenansicht.
 */
import { addMonths, berlinToUtc, formatDateLong, monthName, startOfMonth, startOfWeek, toIsoDate, utcZeitInBerlin, weekdayIndex } from '../shared/time.ts'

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

/*
 * toIsoDate und der Offset (N-666): 1996–2100 rechnet `shared/time.ts` mit der EU-Regel statt über Intl. Soll-Literale an beiden
 * Sprüngen (Tageswechsel inklusive), dazu der Abgleich mit einem eigenen Intl-Formatierer des Tests an den Sprüngen jedes Jahres
 * (alle 30 Minuten, ±3 Stunden) und quer durch alle Jahre (alle 7 h 13 min). Außerhalb (1995, 2101) und bei Bruchteilen von Sekunden
 * bleibt der Intl-Weg: 1995 endete die Sommerzeit schon am letzten Sonntag im September.
 */
const isoTage: Array<[string, string]> = [
  ['2026-03-28T22:59:59Z', '2026-03-28'], // Winter +1: 23:59:59
  ['2026-03-28T23:00:00Z', '2026-03-29'], // Winter: Mitternacht
  ['2026-03-29T00:59:59Z', '2026-03-29'], // eine Sekunde vor der Umstellung
  ['2026-03-29T01:00:00Z', '2026-03-29'], // Umstellung: 03:00
  ['2026-06-30T21:59:59Z', '2026-06-30'], // Sommer +2: 23:59:59
  ['2026-06-30T22:00:00Z', '2026-07-01'], // Sommer: Mitternacht
  ['2026-10-25T00:59:59Z', '2026-10-25'], // eine Sekunde vor der Rückstellung: Sommer 02:59:59
  ['2026-10-25T22:59:59Z', '2026-10-25'], // Winter +1: 23:59:59
  ['2026-10-25T23:00:00Z', '2026-10-26'], // Winter: Mitternacht
  ['2026-12-31T23:00:00Z', '2027-01-01'], // Jahreswechsel
  ['2027-03-27T23:00:00Z', '2027-03-28'], // 2027 Winter
  ['2100-12-31T23:00:00Z', '2101-01-01'], // letztes Regeljahr
  ['1996-10-26T22:00:00Z', '1996-10-27'], // erstes Regeljahr, Sommer vor der Rückstellung
  ['1995-09-24T01:00:00Z', '1995-09-24'], // 1995: Rückstellung im September (Intl-Weg)
  ['2101-06-30T22:00:00Z', '2101-07-01'], // nach 2100: Intl-Weg
]
for (const [utc, soll] of isoTage) erwarte(`toIsoDate ${utc}`, toIsoDate(new Date(utc)), soll)
erwarte('toIsoDate Bruchteil von Sekunden vor Mitternacht', toIsoDate(new Date('2026-06-30T21:59:59.999Z')), '2026-06-30')
erwarte('utcZeitInBerlin 1995 nach dem Septemberende: Winterzeit', utcZeitInBerlin('1995-10-01', '08:00'), '09:00')
erwarte('utcZeitInBerlin 1995 davor: Sommerzeit', utcZeitInBerlin('1995-09-23', '08:00'), '10:00')
erwarte('utcZeitInBerlin 1996 im Oktober vor dem Sonntag: Sommerzeit', utcZeitInBerlin('1996-10-26', '08:00'), '10:00')
erwarte('utcZeitInBerlin 2101: Sommerzeit', utcZeitInBerlin('2101-07-01', '08:00'), '10:00')
erwarte('berlinToUtc 00:00 im Sommer', berlinToUtc('2026-07-01', '00:00').toISOString(), '2026-06-30T22:00:00.000Z')
erwarte('berlinToUtc 03:00 nach der Umstellung', berlinToUtc('2026-03-29', '03:00').toISOString(), '2026-03-29T01:00:00.000Z')
erwarte('berlinToUtc 00:00 im Winter', berlinToUtc('2026-12-01', '00:00').toISOString(), '2026-11-30T23:00:00.000Z')

/* Der Zweck: im Regeljahrbereich kein Intl-Aufruf mehr, außerhalb weiter (Zähler an der Prototyp-Methode). */
const formatToPartsEcht = Intl.DateTimeFormat.prototype.formatToParts
let intlAufrufe = 0
Intl.DateTimeFormat.prototype.formatToParts = function (this: Intl.DateTimeFormat, d?: Date | number) {
  intlAufrufe++
  return formatToPartsEcht.call(this, d)
}
toIsoDate(new Date('2026-07-01T12:00:00Z'))
utcZeitInBerlin('2026-07-01', '08:00')
berlinToUtc('2026-07-01', '08:00')
erwarte('Regeljahr: kein Intl-Aufruf in toIsoDate, utcZeitInBerlin, berlinToUtc', intlAufrufe, 0)
toIsoDate(new Date('2101-07-01T12:00:00Z'))
erwarte('nach 2100: toIsoDate fragt Intl (ein Aufruf)', intlAufrufe, 1)
toIsoDate(new Date('1995-07-01T12:00:00Z'))
erwarte('vor 1996: toIsoDate fragt Intl (zweiter Aufruf)', intlAufrufe, 2)
utcZeitInBerlin('2026-07-01', '08:00')
erwarte('Regeljahr: der Offset kommt aus der Regel, kein weiterer Intl-Aufruf', intlAufrufe, 2)
toIsoDate(new Date('2100-07-01T12:00:00Z'))
toIsoDate(new Date('1996-07-01T12:00:00Z'))
erwarte('erstes (1996) und letztes (2100) Regeljahr gehören noch zur Regel, kein Intl-Aufruf', intlAufrufe, 2)
Intl.DateTimeFormat.prototype.formatToParts = formatToPartsEcht

const berlin = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
const bezug = (ms: number) => berlin.format(new Date(ms)) // „JJJJ-MM-TT HH:MM:SS“, unabhängig vom Prüfling
/** Letzter Sonntag des Monats `m` (1–12) um 01:00 UTC, Millisekunden. */
const sprung = (y: number, m: number) => {
  for (let tag = 31; ; tag--) {
    const t = Date.UTC(y, m - 1, tag, 1)
    if (new Date(t).getUTCMonth() === m - 1 && new Date(t).getUTCDay() === 0) return t
  }
}
let abweichungen = 0
let proben = 0
const probe = (ms: number) => {
  proben++
  if (toIsoDate(new Date(ms)) !== bezug(ms).slice(0, 10) && abweichungen++ < 5) fehler.push(`toIsoDate ${new Date(ms).toISOString()}: ${toIsoDate(new Date(ms))} statt ${bezug(ms).slice(0, 10)}`)
  const tag = new Date(ms).toISOString().slice(0, 10)
  const soll = bezug(ms).slice(11, 16)
  const minuten = new Date(ms).getUTCHours() * 60 + new Date(ms).getUTCMinutes()
  if (new Date(ms).getUTCSeconds() === 0 && utcZeitInBerlin(tag, `${String(Math.floor(minuten / 60)).padStart(2, '0')}:${String(minuten % 60).padStart(2, '0')}`) !== soll && abweichungen++ < 5) fehler.push(`utcZeitInBerlin ${new Date(ms).toISOString()} statt ${soll}`)
}
for (let y = 1994; y <= 2102; y++) {
  for (const m of [3, 10]) for (let min = -180; min <= 180; min += 30) probe(sprung(y, m) + min * 60000)
  for (let ms = Date.UTC(y, 0, 1); ms < Date.UTC(y + 1, 0, 1); ms += (7 * 60 + 13) * 60000) probe(ms)
}
erwarte(`Sprünge und Querschnitt 1994–2102 gegen eigenen Intl-Bezug (${proben} Zeitpunkte): Abweichungen`, abweichungen, 0)

if (fehler.length) {
  console.error(`check-time-berlin: ${fehler.length} von ${pruefungen} Prüfungen fehlgeschlagen`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(`check-time-berlin: ${pruefungen} Prüfungen ok`)
