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
import { pruefeVorschlag } from './lib/anime2you-vorschlag.ts'
import { baldImTv } from './fetch-tv-programm.ts'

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

// Gegenprobe der Artikel-Lesung: Der Dezember vor einem Januar-Artikel zählt, ältere Tage und genannte alte Jahre nicht
const gegenprobe = (tag: string, datum: string, veroeffentlicht: string) => {
  const zitat = `»Titel A« ist ${tag} bei Netflix mit deutscher Synchronisation verfügbar.`
  const r = pruefeVorschlag({ titel: 'Titel A', art: 'start', plattform: 'netflix', anbieter: 'Netflix', sender: null, datum, uhrzeit: null, wochentage: null, sprache: 'deutsch', folgen: null, zitat, unsicher: null }, { text: zitat, titel: 'Titel A', veroeffentlicht })
  return 'ok' in r ? r.ok.datum : r.grund
}
const ZU_ALT = 'Tag außerhalb von Artikeljahr bis +3 Jahre'
assert.equal(gegenprobe('seit dem 28. Dezember', '2026-12-28', '2027-01-01'), '2026-12-28', 'Gegenprobe: Start vor Neujahr, Artikel danach')
assert.equal(gegenprobe('seit dem 28. Dezember 2026', '2026-12-28', '2027-01-04'), '2026-12-28', 'Gegenprobe: das Jahr steht dabei')
assert.equal(gegenprobe('ab dem 15. Januar', '2027-01-15', '2026-12-31'), '2027-01-15', 'Gegenprobe: Silvester-Artikel nennt den Januar')
assert.equal(gegenprobe('seit dem 28. Dezember 2025', '2025-12-28', '2027-01-04'), ZU_ALT, 'Gegenprobe: ein Jahr zu alt')
assert.equal(gegenprobe('seit dem 4. Oktober 2026', '2026-10-04', '2027-01-04'), ZU_ALT, 'Gegenprobe: im Januar zählen nur November und Dezember')
assert.equal(gegenprobe('seit dem 28. Dezember 2026', '2026-12-28', '2027-04-04'), ZU_ALT, 'Gegenprobe: im April ist der Dezember vorbei')

// „Bald im TV“ bei tv.de: Tag ohne Jahr gegen den Tag des Abrufs
const bald = (zeit: string, heute: string) => baldImTv(`Bald im TV <img alt="Sender X" src="x"> <a href="/sendung/reihe,123/">Reihe: Folge</a> <span class="time">${zeit}</span>`, heute, 'Reihe').map((s) => `${s.start.slice(0, 16)} bis ${s.ende.slice(0, 16)}`)
assert.deepEqual(bald('31.12., 23:40 - 00:10 Uhr', '2027-01-01'), ['2026-12-31T23:40 bis 2027-01-01T00:10'], 'tv.de am 01.01.: die Sendung über Mitternacht begann gestern')
assert.deepEqual(bald('31.12., 23:40 - 00:10 Uhr', '2026-12-28'), ['2026-12-31T23:40 bis 2027-01-01T00:10'], 'tv.de am 28.12.')
assert.deepEqual(bald('02.01., 20:15 - 20:45 Uhr', '2026-12-31'), ['2027-01-02T20:15 bis 2027-01-02T20:45'], 'tv.de an Silvester nennt den Januar')
assert.deepEqual(bald('02.01., 20:15 - 20:45 Uhr', '2027-01-01'), ['2027-01-02T20:15 bis 2027-01-02T20:45'], 'tv.de am 01.01. nennt morgen')

console.log('check-jahr-ohne-angabe: alle Fälle grün')
