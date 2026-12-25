/**
 * Zeitpunkte der Zeitprobe (`tools/zeitprobe.mjs`): die Tage, an denen Kalenderlogik kippt, vom heutigen Tag aus gerechnet.
 * Rein: bekommt den Tag (Berlin, „JJJJ-MM-TT“) und liest keine Uhr. `iso` ist UTC, wie die Läufer von GitHub rechnen.
 */
const TAG_MS = 86_400_000
/** Weiter voraus probt sie nicht: Der Bestand steht still, je ferner der Tag, desto mehr Befunde kommen nur daher. */
export const HORIZONT_TAGE = 100
const MONATSANFAENGE = 4
const MITTAG = '12:00'
/** 22:30 und 23:30 UTC: Im Sommer ist es ab 22:00 UTC in Berlin schon der nächste Tag, im Winter ab 23:00 UTC. */
const VOR_WECHSEL = '22:30'
const NACH_WECHSEL = '23:30'

const tagNach = (tag, n) => new Date(Date.parse(`${tag}T00:00:00Z`) + n * TAG_MS).toISOString().slice(0, 10)
const wochentag = (tag) => new Date(`${tag}T00:00:00Z`).getUTCDay()

/** Erster Montag ab dem 4. Januar: Von da an liegt die ganze Woche im neuen Jahr. */
function ersterMontagNachNeujahr(jahr) {
  const vierter = `${jahr}-01-04`
  return tagNach(vierter, (8 - wochentag(vierter)) % 7)
}

/** Die Umstellungen eines Jahres: letzter Sonntag im März und im Oktober. */
const umstellungen = (jahr) => [`${jahr}-03-31`, `${jahr}-10-31`].map((letzter) => tagNach(letzter, -wochentag(letzter)))

/** Die nächsten Monatsanfänge nach `heute`. */
function monatsanfaenge(heute) {
  const [jahr, monat] = heute.split('-').map(Number)
  return Array.from({ length: MONATSANFAENGE }, (_, i) => new Date(Date.UTC(jahr, monat + i, 1)).toISOString().slice(0, 10))
}

/** Alle Zeitpunkte von morgen bis in `tage` Tagen, nach Zeit geordnet und ohne Doppel: `[{ name, iso }]`. */
export function zeitpunkte(heute, tage = HORIZONT_TAGE) {
  const jahr = Number(heute.slice(0, 4))
  const morgen = tagNach(heute, 1)
  const silvester = `${jahr}-12-31`
  const roh = [
    ['morgen', morgen, MITTAG],
    ['morgen, 22:30 UTC', morgen, VOR_WECHSEL],
    ['morgen, 23:30 UTC', morgen, NACH_WECHSEL],
    ['Neujahr', `${jahr + 1}-01-01`, MITTAG],
    ...monatsanfaenge(heute).map((tag) => ['Monatsanfang', tag, MITTAG]),
    ['in einer Woche', tagNach(heute, 7), MITTAG],
    ['Silvester, 23:30 in Berlin', silvester, VOR_WECHSEL],
    ['Neujahr, 00:30 in Berlin, UTC noch altes Jahr', silvester, NACH_WECHSEL],
    ...[jahr, jahr + 1].map((j) => ['erster Montag im neuen Jahr', ersterMontagNachNeujahr(j), MITTAG]),
    ...[jahr, jahr + 1].flatMap(umstellungen).flatMap((tag) => [
      ['Zeitumstellung', tag, MITTAG],
      ['Zeitumstellung, 22:30 UTC', tag, VOR_WECHSEL],
    ]),
  ]
  const ende = tagNach(heute, tage)
  const punkte = roh.filter(([, tag]) => tag > heute && tag <= ende).map(([name, tag, zeit]) => ({ name, iso: `${tag}T${zeit}:00.000Z` }))
  return punkte.sort((a, b) => a.iso.localeCompare(b.iso)).filter((p, i, alle) => alle.findIndex((q) => q.iso === p.iso) === i)
}

/** Dateiname eines Zeitpunkts: „2026-12-31T2230“. */
export const kurzform = (iso) => iso.slice(0, 16).replace(':', '')
