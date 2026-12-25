/**
 * Zusicherung (25.12.2026): Ein Januar-Artikel, der einen Dezembertag ohne Jahr nennt („Start: 28. Dezember“, schon verfügbar), meint den vergangenen.
 * Bis dahin wurde daraus ein deutscher Termin elf Monate voraus. Der Fall ist üblich: Im Artikel vom 10.10.2026 stand „Start: 4. Oktober“.
 * Ein Ende („Verfügbar bis 31. Dezember“) liegt dagegen nie vor dem Artikel. Nur reine Funktionen. Aufruf: `tsx pipeline/check-jahr-ohne-angabe.ts`
 */
import assert from 'node:assert/strict'
import { jahrOhneAngabe } from './lib/kalender-tag.ts'
import { datumAus, monatAus } from './lib/aussagen.ts'
import { aussagenAusAnime2You } from './lib/aussagen-anime2you.ts'
import { leseVerschiebungstabelle } from './lib/disc-verschiebungen.ts'
import { leseSammelartikel } from './lib/sammelartikel.ts'

// [Monat, Artikeltag, Jahr] an jeder Grenze von beiden Seiten
const FAELLE: [number, string, number][] = [
  [12, '2027-01-02', 2026],
  [11, '2027-01-31', 2026],
  [10, '2027-01-02', 2027],
  [12, '2027-02-28', 2026],
  [11, '2027-02-01', 2027],
  [12, '2027-03-01', 2027],
  [1, '2027-01-02', 2027],
  [1, '2026-12-31', 2027],
  [6, '2026-12-31', 2026],
  [5, '2026-12-31', 2027],
  [1, '2026-08-01', 2027],
  [1, '2026-07-31', 2026],
]
for (const [monat, artikel, jahr] of FAELLE) assert.equal(jahrOhneAngabe(monat, artikel), jahr, `Monat ${monat} im Artikel vom ${artikel}`)
assert.equal(jahrOhneAngabe(12, '2027-01-02', true), 2027, 'eine Frist liegt nie vor dem Artikel')
assert.equal(jahrOhneAngabe(1, '2026-12-31', true), 2027, 'eine Frist im Januar aus dem Dezember-Artikel')

assert.equal(datumAus('28. Dezember', '2027-01-02'), '2026-12-28')
assert.equal(datumAus('28.12.', '2027-01-02'), '2026-12-28')
assert.equal(datumAus('28. Dezember 2027', '2027-01-02'), '2027-12-28', 'ein genanntes Jahr gilt immer')
assert.equal(datumAus('31. Dezember', '2027-01-02', true), '2027-12-31')
assert.equal(monatAus('OmU: Dezember', '2027-01-02'), '2026-12')

// Die Leser: ein ausführlicher Block, wie Anime2You ihn schreibt
const ARTIKEL = '2027-01-02'
const block = ['»Titel A« ab sofort auf Netflix verfügbar', 'Ab sofort:', '»Titel A« (Dub)', 'Start: 28. Dezember', 'Verfügbar bis: 31. Dezember', 'Sprache: Deutsch, Japanisch (UT)', 'Stream: Netflix']
const [aussage] = aussagenAusAnime2You(block, { url: 'https://www.anime2you.de/news/900001/x/', veroeffentlicht: ARTIKEL, ueberschrift: block[0]! })
assert.equal(aussage?.datum, '2026-12-28', 'Leser der Aussagen: der Start ist vergangen')
assert.equal(aussage?.bis, '2027-12-31', 'Leser der Aussagen: das Ende steht aus')
const kurz = (kopf: string) => leseSammelartikel([kopf, 'Sprache: Deutsch, Japanisch (UT)', 'Stream: Netflix'].join('\n'), ARTIKEL).map((e) => e.datum)
assert.deepEqual(kurz('28. Dezember: »Titel A«'), ['2026-12-28'], 'Sammelartikel, Tag im Kopf')
assert.deepEqual(kurz('Ab 08.01.: »Titel A«'), ['2027-01-08'], 'Sammelartikel, künftiger Tag')

// Verschobene Discs: „Titel | Alt | Neu“ ohne Jahr
const tabelle = (alt: string, neu: string, am = ARTIKEL) => leseVerschiebungstabelle(`<table><tr><td>Titel A</td><td>${alt}</td><td>${neu}</td></tr></table>`, am).map((v) => `${v.alt}→${v.neu}`)
assert.deepEqual(tabelle('18.12.', '15.01.'), ['2026-12-18→2027-01-15'], 'aus dem Dezember in den Januar')
assert.deepEqual(tabelle('15.01.', '26.02.'), ['2027-01-15→2027-02-26'], 'beide Tage voraus')
assert.deepEqual(tabelle('15.08.', '20.11.'), ['2027-08-15→2027-11-20'], 'weit voraus bleibt im Jahr')
assert.deepEqual(tabelle('11.12.', '18.12.', '2026-12-19'), ['2026-12-11→2026-12-18'], 'Dezember-Artikel unverändert')
assert.deepEqual(tabelle('18.12.', '15.01.', '2026-12-19'), ['2026-12-18→2027-01-15'], 'Dezember-Artikel nennt den Januar')
assert.deepEqual(tabelle('30.06.', '14.08.', '2026-12-19'), ['2026-06-30→2026-08-14'], 'ein halbes Jahr zurück ist vergangen')
assert.deepEqual(tabelle('15.06.', '14.08.', '2026-12-31'), ['2027-06-15→2027-08-14'], 'mehr als ein halbes Jahr zurück ist das Folgejahr')

console.log('check-jahr-ohne-angabe: alle Fälle grün')
