/**
 * Kontingent-Takt (Daniel 13.12.2026): Das Wochenkontingent wird im Takt verbraucht, intensiv nur in den 12 h vor dem Reset.
 * Reset: Freitag 01:00 Europe/Berlin. Normalbetrieb: Fr 01:00 bis Do 13:00 (156 h). Grenze = 75 % × Stunden seit Reset / Länge dieses Zeitraums.
 * Über der Grenze: sparen. Bis zur Grenze: normal. Ab Do 13:00: intensiv (Grenze 100 %). Sommer-/Winterzeit über Intl, kein fester Offset.
 * Aufruf: node tools/kontingent-takt.mjs <prozent> [--jetzt <ISO>] [--json]
 */
import { pathToFileURL } from 'node:url'

const ZONE = 'Europe/Berlin'
const STUNDE = 3600000
const TAKT_ANTEIL = 75
const FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' })
const WOCHENTAG = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 0 }

function lokal(ms) {
  const t = Object.fromEntries(FORMAT.formatToParts(new Date(ms)).map((p) => [p.type, p.value]))
  return { jahr: +t.year, monat: +t.month, tag: +t.day, stunde: +t.hour, minute: +t.minute, wochentag: WOCHENTAG[t.weekday] }
}

/** Offset der Berliner Zeit gegenüber UTC in ms zum Zeitpunkt `ms`. */
function versatz(ms) {
  const l = lokal(ms)
  return Date.UTC(l.jahr, l.monat - 1, l.tag, l.stunde, l.minute) - Math.floor(ms / 60000) * 60000
}

/** Zeitpunkt (ms) einer Berliner Wandzeit; Tag darf über den Monat hinauslaufen. */
function berlinZeit(jahr, monat, tag, stunde, minute = 0) {
  const roh = Date.UTC(jahr, monat - 1, tag, stunde, minute)
  const erste = roh - versatz(roh)
  return roh - versatz(erste)
}

/** Berliner Kalendertag von `ms`, um `tage` verschoben, als Zeitpunkt der Wandzeit `stunde`:00. */
const tagUm = (l, tage, stunde) => berlinZeit(l.jahr, l.monat, l.tag + tage, stunde)

/** @returns {{prozent:number, grenze:number, stundenSeitReset:number, modus:'sparen'|'normal'|'intensiv', naechsterReset:string}} */
export function taktModus(prozent, jetzt = new Date()) {
  const ms = jetzt.getTime()
  const l = lokal(ms)
  let zurueck = (l.wochentag - WOCHENTAG.Fri + 7) % 7
  let reset = tagUm(l, -zurueck, 1)
  if (reset > ms) {
    zurueck += 7
    reset = tagUm(l, -zurueck, 1)
  }
  const lr = lokal(reset)
  const fensterBeginn = berlinZeit(lr.jahr, lr.monat, lr.tag + 6, 13) // Do 13:00 derselben Woche
  const naechster = berlinZeit(lr.jahr, lr.monat, lr.tag + 7, 1)
  const stunden = (ms - reset) / STUNDE
  const intensiv = ms >= fensterBeginn
  const grenze = intensiv ? 100 : (TAKT_ANTEIL * (ms - reset)) / (fensterBeginn - reset)
  const modus = intensiv ? 'intensiv' : prozent > grenze ? 'sparen' : 'normal'
  return { prozent, grenze, stundenSeitReset: stunden, modus, naechsterReset: new Date(naechster).toISOString() }
}

function zeile(r, resetText) {
  return `Takt: ${r.prozent} % genutzt, Grenze ${Math.round(r.grenze)} % (${Math.round(r.stundenSeitReset)} h seit Reset ${resetText}) → ${r.modus}`
}

function main(argv) {
  const json = argv.includes('--json')
  const i = argv.indexOf('--jetzt')
  const rest = argv.filter((a, k) => a !== '--json' && a !== '--jetzt' && (i < 0 || k !== i + 1))
  const prozent = Number(rest[0])
  const jetzt = i >= 0 ? new Date(argv[i + 1]) : new Date()
  if (rest.length !== 1 || !Number.isFinite(prozent) || prozent < 0 || prozent > 100 || Number.isNaN(jetzt.getTime())) {
    console.error('Aufruf: node tools/kontingent-takt.mjs <prozent 0-100> [--jetzt <ISO>] [--json]')
    return 2
  }
  const r = taktModus(prozent, jetzt)
  const reset = lokal(Date.parse(r.naechsterReset) - 7 * 24 * STUNDE + 12 * STUNDE) // Mittag der Reset-Woche, nur für das Datum der Zeile
  const p = (n) => String(n).padStart(2, '0')
  const resetText = `Fr ${p(reset.tag)}.${p(reset.monat)}. 01:00`
  const aus = { prozent: r.prozent, grenze: Math.round(r.grenze * 10) / 10, stundenSeitReset: Math.round(r.stundenSeitReset * 100) / 100, modus: r.modus, naechsterReset: r.naechsterReset }
  console.log(json ? JSON.stringify(aus) : zeile(r, resetText))
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
