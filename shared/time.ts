/**
 * Zeit-Helfer. Alle Termine im Datensatz sind Ortszeit Europe/Berlin.
 * Für ICS und Google Calendar brauchen wir daraus echtes UTC — inklusive
 * korrektem Sommerzeit-Sprung, deshalb wird der Offset pro Termin über
 * Intl bestimmt statt fest verdrahtet.
 */

export const TZ = 'Europe/Berlin'

let formatter: Intl.DateTimeFormat | undefined

/** Erst beim ersten Gebrauch gebaut: Der Bau kostet beim Laden rund 20 ms, viele Prozesse und Seiten laden das Modul nur für reine Datumsrechnung. */
function partsFormatter(): Intl.DateTimeFormat {
  return (formatter ??= new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }))
}

/** Erstes und letztes Jahr, für das die EU-Regel gilt (Ende der Sommerzeit am letzten Sonntag im Oktober seit 1996). */
const EU_VON = 1996
const EU_BIS = 2100
const sommerzeitFenster: Array<readonly [number, number]> = []

/** Tag des letzten Sonntags im Monat `m` (0-basiert) des Jahres `y`. */
function letzterSonntag(y: number, m: number): number {
  const letzter = new Date(Date.UTC(y, m + 1, 0))
  return letzter.getUTCDate() - letzter.getUTCDay()
}

/**
 * Offset Berlins gegenüber UTC in Minuten nach der EU-Regel (Sommerzeit von 01:00 UTC am letzten Sonntag im März bis 01:00 UTC am
 * letzten Sonntag im Oktober), ohne Intl; `undefined` außerhalb der Jahre 1996–2100 und bei ungültigem Datum (dann rechnet Intl).
 * Das Jahr der Regel ist das UTC-Jahr; der Offset ist vom Sprung an Neujahr unberührt (beide Seiten Winterzeit).
 */
function euOffsetMinuten(utcDate: Date): number | undefined {
  const jahr = utcDate.getUTCFullYear()
  if (!(jahr >= EU_VON && jahr <= EU_BIS)) return undefined
  const [von, bis] = (sommerzeitFenster[jahr - EU_VON] ??= [Date.UTC(jahr, 2, letzterSonntag(jahr, 2), 1), Date.UTC(jahr, 9, letzterSonntag(jahr, 9), 1)])
  const ms = utcDate.getTime()
  return ms >= von && ms < bis ? 120 : 60
}

/**
 * Offset der Zone gegenüber UTC in Minuten, für den gegebenen Zeitpunkt. 1996–2100: Regel ohne Intl (jeder Intl-Aufruf kostet
 * Mikrosekunden, im Panel sind es mehrere Dutzend, N-666); alles andere wie bisher über Intl. Die Aufrufer übergeben ganze Minuten.
 */
function zoneOffsetMinutes(utcDate: Date): number {
  return euOffsetMinuten(utcDate) ?? intlOffsetMinutes(utcDate)
}

/** Offset über Intl: gilt für jedes Jahr, ist aber langsam. */
function intlOffsetMinutes(utcDate: Date): number {
  const parts = partsFormatter().formatToParts(utcDate)
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  )
  return (asUtc - utcDate.getTime()) / 60000
}

/**
 * Eine UTC-Uhrzeit an einem Tag als Berliner Ortszeit: "2026-09-25" + "08:00" → "10:00",
 * "2026-11-06" + "08:00" → "09:00". Für feste Weltzeiten wie Netflix' Anime-Starts
 * (17:00 JST = 08:00 UTC).
 */
export function utcZeitInBerlin(date: string, utcZeit: string): string {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = utcZeit.split(':').map(Number)
  const punkt = new Date(Date.UTC(y, m - 1, d, hh, mm))
  const minuten = (((hh * 60 + mm + zoneOffsetMinutes(punkt)) % 1440) + 1440) % 1440
  return `${String(Math.floor(minuten / 60)).padStart(2, '0')}:${String(minuten % 60).padStart(2, '0')}`
}

/** "2026-08-13" + "17:30" (Berliner Ortszeit) → echter UTC-Zeitpunkt. */
export function berlinToUtc(date: string, time = '00:00'): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const naive = Date.UTC(y, m - 1, d, hh, mm)
  // Zwei Durchläufe, damit der Offset auch direkt an der Umstellung stimmt.
  let guess = new Date(naive - zoneOffsetMinutes(new Date(naive)) * 60000)
  guess = new Date(naive - zoneOffsetMinutes(guess) * 60000)
  return guess
}

/** ISO-Datum "YYYY-MM-DD" eines Date-Objekts in Berliner Ortszeit. */
export function toIsoDate(d: Date): string {
  const eu = euOffsetMinuten(d)
  if (eu !== undefined) return new Date(d.getTime() + eu * 60000).toISOString().slice(0, 10)
  const parts = partsFormatter().formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Heutiges Datum in Berliner Ortszeit als "YYYY-MM-DD". */
export function todayIso(): string {
  return toIsoDate(new Date())
}

/**
 * Aktuelle Uhrzeit in Berliner Ortszeit als "HH:MM".
 *
 * Bewusst im selben Format wie `schedule.time`, damit sich beides mit einem
 * schlichten Zeichenketten-Vergleich ordnen lässt — `"18:30" >= "17:45"` stimmt,
 * solange beide Seiten zweistellig sind. Wie `toIsoDate` ohne Intl, solange die EU-Regel gilt (die Woche fragt je Kachel).
 */
export function nowHhMm(): string {
  const d = new Date()
  const eu = euOffsetMinuten(d)
  if (eu !== undefined) return new Date(d.getTime() + eu * 60000).toISOString().slice(11, 16)
  const parts = partsFormatter().formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)!.value
  return `${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}`
}

const TAGE_IM_MONAT = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const ZWEISTELLIG = Array.from({ length: 32 }, (_, i) => (i < 10 ? '0' : '') + i)

/** Ziffer an Stelle `i` oder -1, wenn dort keine steht. */
function ziffer(s: string, i: number): number {
  const c = s.charCodeAt(i) - 48
  return c >= 0 && c <= 9 ? c : -1
}

/** Tage des Monats `m` (1–12) im Jahr, dessen vier Ziffern vorn in `iso` stehen. */
function tageImMonat(iso: string, m: number): number {
  if (m !== 2) return TAGE_IM_MONAT[m - 1]
  const y = Number(iso.slice(0, 4))
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28
}

/**
 * Rechnet mit reinen Datumsstrings, ohne Zeitzonen-Drift. Läuft beim Start der Kalender-Seite rund 15.800-mal (N-610):
 * Der häufige Fall (`JJJJ-MM-TT` ab Jahr 1000, ganzer Schritt, Ergebnis im selben Monat) kommt ohne Date-Objekt aus;
 * alles andere (Monats-/Jahreswechsel, Überlauf wie `2026-02-31`, Kurzformen, Ungültiges) rechnet wie bisher über Date.UTC.
 */
export function addDays(iso: string, days: number): string {
  if (iso.length === 10 && iso.charCodeAt(4) === 45 && iso.charCodeAt(7) === 45 && Number.isInteger(days)) {
    const m1 = ziffer(iso, 5)
    const m2 = ziffer(iso, 6)
    const d1 = ziffer(iso, 8)
    const d2 = ziffer(iso, 9)
    const m = m1 * 10 + m2
    const d = d1 * 10 + d2
    const jahrOk = ziffer(iso, 0) > 0 && ziffer(iso, 1) >= 0 && ziffer(iso, 2) >= 0 && ziffer(iso, 3) >= 0
    if (jahrOk && m1 >= 0 && m2 >= 0 && d1 >= 0 && d2 >= 0 && m >= 1 && m <= 12) {
      const tage = tageImMonat(iso, m)
      const neuerTag = d + days
      if (neuerTag >= 1 && neuerTag <= tage) return iso.slice(0, 8) + ZWEISTELLIG[neuerTag]
    }
  }
  const [y, m, d] = iso.split('-').map(Number)
  const t = Date.UTC(y, m - 1, d) + days * 86400000
  const dt = new Date(t)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`
}

export function diffDays(a: string, b: string): number {
  const p = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((p(b) - p(a)) / 86400000)
}

export type AbstandEinheit = 'heute' | 'morgen' | 'tage' | 'wochen' | 'monate' | 'jahre'

/**
 * Abstand in Tagen als grobe Angabe, abgerundet: Tage, ab 7 Tagen Wochen, ab 4,5 Wochen Monate,
 * ab 365 Tagen Jahre (Daniel, 11.10.2026). Vergangenes zählt als „heute".
 */
export function abstandGrob(tage: number): { einheit: AbstandEinheit; anzahl: number } {
  if (tage <= 0) return { einheit: 'heute', anzahl: 0 }
  if (tage === 1) return { einheit: 'morgen', anzahl: 1 }
  if (tage < 7) return { einheit: 'tage', anzahl: tage }
  if (tage < 31.5) return { einheit: 'wochen', anzahl: Math.floor(tage / 7) }
  if (tage < 365) return { einheit: 'monate', anzahl: Math.max(1, Math.floor(tage / 30.44)) }
  return { einheit: 'jahre', anzahl: Math.floor(tage / 365) }
}

/** 0 = Montag … 6 = Sonntag. */
export function weekdayIndex(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

/** Montag der Woche, in der `iso` liegt. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -weekdayIndex(iso))
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const total = y * 12 + (m - 1) + months
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${ny}-${p(nm)}-${p(Math.min(d, lastDay))}`
}

const NAMES = {
  long: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
  short: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
  months: [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
  ],
} as const

export function weekdayName(iso: string, short = false): string {
  const i = weekdayIndex(iso)
  return short ? NAMES.short[i] : NAMES.long[i]
}

export function monthName(monthIndex0: number): string {
  return NAMES.months[monthIndex0]
}

/**
 * "2026-08-13" → "13.08.2026", monatsgenau "2027-01" → "01.2027". Nimmt auch einen ISO-Zeitpunkt
 * ("2026-08-12T22:30:00.000Z", wie `verpasst.erwartetAm`) und liefert dessen Berliner Kalendertag.
 * Ein Zeitpunkt wird am Muster "JJJJ-MM-TTT…" erkannt, nicht an der Länge. Text ohne Bindestrich
 * ("Herbst 2026") bleibt unverändert.
 */
const ZEITPUNKT = /^\d{4}-\d{2}-\d{2}T/

export function formatDate(iso: string): string {
  const zeitpunkt = ZEITPUNKT.test(iso) ? new Date(iso) : null
  const tag = zeitpunkt && !Number.isNaN(zeitpunkt.getTime()) ? toIsoDate(zeitpunkt) : iso
  const [y, m, d] = tag.split('-')
  if (m === undefined) return iso
  return d === undefined ?`${m}.${y}` : `${d}.${m}.${y}`
}

/** "2026-08-13" → "13. August 2026" */
export function formatDateLong(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d}. ${monthName(m - 1)} ${y}`
}

/** Kompakter UTC-Stempel für ICS und Google Calendar: 20260813T153000Z */
export function toIcsStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}
