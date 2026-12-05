/**
 * Tests für sechs bisher direkt ungetestete Funktionen aus `shared/` (Nacht-Auftrag Q8b, Issue 4420): `icsKopf` (Kopf der Kalenderdatei,
 * Zeilenenden und Faltung nach RFC 5545), `jetztBerlin` (Berliner Ortszeit mit fester Uhr, Sommer-/Winterzeit und Umstellungstage),
 * `ankuendigungsWort`, `amazonSearchUrl`, `primeVideoSearchUrl` (leere und sonderzeichenhaltige Titel) und `toIcsStamp` (UTC-Stempel).
 * Soll-Werte sind Literale, keine Rückgabe des Prüflings; die Uhr steht fest (`festeUhr`). Läuft in `check:logic`.
 */
import { festeUhr } from '../tools/feste-uhr.ts'
import { icsKopf } from '../shared/ics.ts'
import { jetztBerlin } from '../shared/kostenlos.ts'
import { ankuendigungsWort } from '../shared/news-typen.ts'
import { amazonSearchUrl, primeVideoSearchUrl } from '../shared/plattform-suche.ts'
import { berlinToUtc, toIcsStamp } from '../shared/time.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return
  fehler++
  console.error(`FEHLER: ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

/* icsKopf: feste Zeilenfolge, jede Zeile mit CRLF, Namen nach RFC 5545 §3.3.11 maskiert, Zeilen über 75 Oktette gefaltet. */
const KOPF_ANFANG =
  'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//anime-kalender-de//Anime-Kalender DE//DE\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n'
const KOPF_ENDE = 'X-WR-TIMEZONE:Europe/Berlin\r\nREFRESH-INTERVAL;VALUE=DURATION:PT12H\r\nX-PUBLISHED-TTL:PT12H\r\n'
const BESCHREIBUNG =
  'X-WR-CALDESC:Alle Anbieter. Auf Deutsch. Daten von anime-kalender.de unter \r\n' +
  ' CC BY 4.0. Hinweise für Webseiten und Apps: https://anime-kalender.de/#/a\r\n' +
  ' bo\r\n'
gleich('kopf: Standardname, ganzer Kopf', icsKopf(), `${KOPF_ANFANG}X-WR-CALNAME:Anime-Kalender DE\r\n${BESCHREIBUNG}${KOPF_ENDE}`)
gleich('kopf: eigener Name', icsKopf('Meine Woche'), `${KOPF_ANFANG}X-WR-CALNAME:Meine Woche\r\n${BESCHREIBUNG}${KOPF_ENDE}`)
gleich('kopf: Semikolon, Komma, Backslash, Zeilenumbruch maskiert', icsKopf('A;B,C\\D\nE').split('\r\n')[5], 'X-WR-CALNAME:A\\;B\\,C\\\\D\\nE')
gleich('kopf: CRLF im Namen wird ein \\n', icsKopf('A\r\nB').split('\r\n')[5], 'X-WR-CALNAME:A\\nB')
gleich('kopf: leerer Name bleibt eine Zeile', icsKopf('').split('\r\n')[5], 'X-WR-CALNAME:')
const lang = icsKopf('x'.repeat(100)).split('\r\n')
gleich('kopf: langer Name wird gefaltet (erste Zeile 75 Zeichen)', lang[5], `X-WR-CALNAME:${'x'.repeat(62)}`)
gleich('kopf: Fortsetzungszeile beginnt mit Leerzeichen', lang[6], ` ${'x'.repeat(38)}`)
const zeilen = icsKopf('Ä;ö,ü '.repeat(20)).split('\r\n')
gleich('kopf: endet mit CRLF (letztes Element leer)', zeilen[zeilen.length - 1], '')
gleich('kopf: kein einzelnes LF außerhalb von CRLF', /(?<!\r)\n/.test(icsKopf('A\nB')), false)
gleich('kopf: keine Zeile über 75 Oktette', zeilen.every((z) => new TextEncoder().encode(z).length <= 75), true)
gleich('kopf: ohne Faltung entfaltet sich die Beschreibung zum vollen Text', icsKopf().replace(/\r\n /g, '').includes('https://anime-kalender.de/#/abo\r\n'), true)

/* jetztBerlin: „YYYY-MM-DDTHH:MM“ in Berliner Ortszeit; die Uhr steht fest. */
const jetztBei = (utc: string): string => {
  const zurueck = festeUhr(utc)
  try {
    return jetztBerlin()
  } finally {
    zurueck()
  }
}
gleich('berlin: Sommer, Mittag', jetztBei('2026-07-15T10:05:00Z'), '2026-07-15T12:05')
gleich('berlin: Winter, Mittag', jetztBei('2026-01-15T10:05:00Z'), '2026-01-15T11:05')
gleich('berlin: Sommer, UTC-Abend ist schon der nächste Berliner Tag', jetztBei('2026-07-15T22:30:00Z'), '2026-07-16T00:30')
gleich('berlin: Winter, UTC-Abend ist schon der nächste Berliner Tag', jetztBei('2026-01-15T23:30:00Z'), '2026-01-16T00:30')
gleich('berlin: Silvester, Jahreswechsel', jetztBei('2026-12-31T23:30:00Z'), '2027-01-01T00:30')
gleich('berlin: Mitternacht Winter zeigt 00, nicht 24', jetztBei('2026-01-15T23:00:00Z'), '2026-01-16T00:00')
gleich('berlin: Mitternacht Sommer zeigt 00, nicht 24', jetztBei('2026-07-15T22:00:00Z'), '2026-07-16T00:00')
gleich('berlin: Minuten einstellig mit Null', jetztBei('2026-01-15T10:07:59Z'), '2026-01-15T11:07')
gleich('berlin: Umstellung März, eine Minute davor (MEZ)', jetztBei('2026-03-29T00:59:00Z'), '2026-03-29T01:59')
gleich('berlin: Umstellung März, genau um 01:00 UTC (MESZ)', jetztBei('2026-03-29T01:00:00Z'), '2026-03-29T03:00')
gleich('berlin: Umstellung Oktober, eine Minute davor (MESZ)', jetztBei('2026-10-24T23:59:00Z'), '2026-10-25T01:59')
gleich('berlin: Oktober, erste 02:30 (MESZ)', jetztBei('2026-10-25T00:30:00Z'), '2026-10-25T02:30')
gleich('berlin: Oktober, zweite 02:30 (MEZ)', jetztBei('2026-10-25T01:30:00Z'), '2026-10-25T02:30')
gleich('berlin: Oktober, nach der Umstellung', jetztBei('2026-10-25T02:00:00Z'), '2026-10-25T03:00')

/* ankuendigungsWort: nur eine belegte Ankündigung heißt „angekündigt“. */
gleich('wort: belegt', ankuendigungsWort(true), 'angekündigt')
gleich('wort: nicht belegt', ankuendigungsWort(false), 'erwartet')
gleich('wort: unbekannt', ankuendigungsWort(undefined), 'erwartet')
gleich('wort: ohne Argument', ankuendigungsWort(), 'erwartet')

/* amazonSearchUrl: „<Titel> Anime Blu-ray“ als k-Parameter, vollständig kodiert. */
gleich('amazon: einfacher Titel', amazonSearchUrl('Naruto'), 'https://www.amazon.de/s?k=Naruto%20Anime%20Blu-ray')
gleich('amazon: leerer Titel lässt ein führendes Leerzeichen', amazonSearchUrl(''), 'https://www.amazon.de/s?k=%20Anime%20Blu-ray')
gleich('amazon: kaum kodierte Zeichen bleiben', amazonSearchUrl('Yu-Gi-Oh!'), 'https://www.amazon.de/s?k=Yu-Gi-Oh!%20Anime%20Blu-ray')
gleich('amazon: & # ? werden kodiert', amazonSearchUrl('Tom & Jerry #1?'), 'https://www.amazon.de/s?k=Tom%20%26%20Jerry%20%231%3F%20Anime%20Blu-ray')
gleich('amazon: Umlaut und Akzent als UTF-8', amazonSearchUrl('Pokémon Öl'), 'https://www.amazon.de/s?k=Pok%C3%A9mon%20%C3%96l%20Anime%20Blu-ray')
gleich('amazon: / = + werden kodiert', amazonSearchUrl('a/b=c+d'), 'https://www.amazon.de/s?k=a%2Fb%3Dc%2Bd%20Anime%20Blu-ray')
gleich('amazon: Titel mit & bleibt ein Parameter', [...new URL(amazonSearchUrl('A&B=C')).searchParams.keys()].join(','), 'k')
gleich('amazon: Rückweg ergibt den Titel mit Zusatz', new URL(amazonSearchUrl('A&B=C')).searchParams.get('k'), 'A&B=C Anime Blu-ray')

/* primeVideoSearchUrl: nur der Titel als k, danach `i=instant-video`; ein „&“ im Titel darf den zweiten Parameter nicht verschlucken. */
gleich('prime: einfacher Titel', primeVideoSearchUrl('Naruto'), 'https://www.amazon.de/s?k=Naruto&i=instant-video')
gleich('prime: leerer Titel', primeVideoSearchUrl(''), 'https://www.amazon.de/s?k=&i=instant-video')
gleich('prime: Leerzeichen und &', primeVideoSearchUrl('Tom & Jerry'), 'https://www.amazon.de/s?k=Tom%20%26%20Jerry&i=instant-video')
gleich('prime: # ? / = +', primeVideoSearchUrl('#1? a/b=c+d'), 'https://www.amazon.de/s?k=%231%3F%20a%2Fb%3Dc%2Bd&i=instant-video')
gleich('prime: Umlaut als UTF-8', primeVideoSearchUrl('Pokémon Öl'), 'https://www.amazon.de/s?k=Pok%C3%A9mon%20%C3%96l&i=instant-video')
gleich('prime: Rückweg ergibt genau den Titel', new URL(primeVideoSearchUrl('A&i=x')).searchParams.get('k'), 'A&i=x')
gleich('prime: i bleibt instant-video trotz „i=x“ im Titel', new URL(primeVideoSearchUrl('A&i=x')).searchParams.get('i'), 'instant-video')

/* toIcsStamp: UTC, ohne Trennzeichen und Millisekunden, Endung Z. */
gleich('stempel: Beispiel aus dem Kommentar', toIcsStamp(new Date('2026-08-13T15:30:00Z')), '20260813T153000Z')
gleich('stempel: Millisekunden entfallen', toIcsStamp(new Date('2026-08-13T15:30:00.999Z')), '20260813T153000Z')
gleich('stempel: Jahresende', toIcsStamp(new Date('2026-12-31T23:59:59Z')), '20261231T235959Z')
gleich('stempel: Epoche', toIcsStamp(new Date(0)), '19700101T000000Z')
gleich('stempel: Schaltjahr 29. Februar', toIcsStamp(new Date('2028-02-29T00:00:00Z')), '20280229T000000Z')
gleich('stempel: Sommerzeit 17:30 Berlin wird 15:30 UTC', toIcsStamp(berlinToUtc('2026-08-13', '17:30')), '20260813T153000Z')
gleich('stempel: Winterzeit 17:30 Berlin wird 16:30 UTC', toIcsStamp(berlinToUtc('2026-01-13', '17:30')), '20260113T163000Z')
gleich('stempel: Berliner Mitternacht im Sommer ist der Vortag in UTC', toIcsStamp(berlinToUtc('2026-07-01', '00:00')), '20260630T220000Z')
gleich('stempel: Umstellungstag März, 03:00 Berlin = 01:00 UTC', toIcsStamp(berlinToUtc('2026-03-29', '03:00')), '20260329T010000Z')
gleich('stempel: Umstellungstag Oktober, 03:00 Berlin = 02:00 UTC', toIcsStamp(berlinToUtc('2026-10-25', '03:00')), '20261025T020000Z')

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('OK: check-shared-ungetestet-sechs-0512')
