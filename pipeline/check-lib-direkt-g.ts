/**
 * Direkte Tests für zwölf reine Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Teil G):
 * `aussagen.ts` (monatAus, anbieterAus, zeitAus), `cr-ja-deckung.ts` (blockSchluessel, blockSchluesselMitNull, slotBelegt),
 * `adn-folgen.ts` (episodeAus, toBerlin, sortiereFolgen), `anisearch-katalog-merkmale.ts` (gleicheGesamtlaufzeit, belegGrund, widerlegtGrund).
 * Alle Soll-Werte stehen als Literale da, von Hand aus dem Code hergeleitet (nie aus dem Prüfling); je Ausgang mindestens zwei Glieder,
 * Grenzen von beiden Seiten. Kein Netz, kein `public/data`, keine Uhr: feste Zeitpunkte.
 */
import { isDeepStrictEqual } from 'node:util'
import { anbieterAus, monatAus, zeitAus } from './lib/aussagen.ts'
import { blockSchluessel, blockSchluesselMitNull, slotBelegt } from './lib/cr-ja-deckung.ts'
import { episodeAus, sortiereFolgen, toBerlin, type AdnVideo } from './lib/adn-folgen.ts'
import { belegGrund, gleicheGesamtlaufzeit, widerlegtGrund, type Pruefling } from './lib/anisearch-katalog-merkmale.ts'
import type { AsEintrag, AsTitel, Kandidat, KatalogTitel } from './lib/anisearch-katalog-abgleich.ts'
import type { CrDubData, CrSerie, CrStaffel } from './lib/crunchyroll-dub.ts'
import type { CrunchyrollEntry } from './lib/crunchyroll.ts'
import type { AdnEpisode } from './lib/adn.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
/** Tiefer Vergleich ohne Schlüsselreihenfolge; `undefined`-Felder zählen wie fehlende. */
const gleich = (name: string, ist: unknown, soll: unknown) =>
  pruefe(name, isDeepStrictEqual(JSON.parse(JSON.stringify(ist ?? null)), JSON.parse(JSON.stringify(soll ?? null))) && (ist === undefined) === (soll === undefined), { ist, soll })

// ---------------------------------------------------------------- aussagen.ts: monatAus
// Rückgabe: „JJJJ-MM“ aus dem ersten Monatsnamen; Jahr der Veröffentlichung, im Folgejahr, wenn monat < monatPub - 6; mit Tagesdatum im Text undefined.
gleich('monatAus: „OmU: Oktober“ im September-Artikel', monatAus('OmU: Oktober', '2026-09-30'), '2026-10')
gleich('monatAus: „März“ mit Umlaut', monatAus('ab März', '2026-02-10'), '2026-03')
gleich('monatAus: „Maerz“ ohne Umlaut, Großschreibung egal', monatAus('MAERZ', '2026-02-10'), '2026-03')
gleich('monatAus: erster Monat gewinnt', monatAus('Oktober und November', '2026-09-30'), '2026-10')
gleich('monatAus: Nicht-Monatswörter davor werden übersprungen', monatAus('Start im Mai', '2026-04-01'), '2026-05')
gleich('monatAus: Dezember-Artikel nennt Januar, nächstes Jahr', monatAus('Januar', '2026-12-15'), '2027-01')
gleich('monatAus: Januar im August-Artikel (1 < 8-6), nächstes Jahr', monatAus('Januar', '2026-08-15'), '2027-01')
gleich('monatAus: Januar im Juli-Artikel (1 < 1 falsch), dasselbe Jahr', monatAus('Januar', '2026-07-15'), '2026-01')
gleich('monatAus: Februar im August-Artikel (2 < 2 falsch), dasselbe Jahr', monatAus('Februar', '2026-08-15'), '2026-02')
gleich('monatAus: Februar im September-Artikel (2 < 3), nächstes Jahr', monatAus('Februar', '2026-09-15'), '2027-02')
gleich('monatAus: Monat mit Tag ist Sache von datumAus, undefined', monatAus('7. Oktober', '2026-09-30'), undefined)
gleich('monatAus: Tag und Monat als Zahlen, undefined', monatAus('12.10. im Oktober', '2026-09-30'), undefined)
gleich('monatAus: kein Monatswort', monatAus('bald auf Crunchyroll', '2026-09-30'), undefined)
gleich('monatAus: leerer Text', monatAus('', '2026-09-30'), undefined)

// ---------------------------------------------------------------- aussagen.ts: anbieterAus
// Rückgabe: Eintrag der Tabelle nach Kleinschreibung und Trimmen, `kanal` nur beim Prime-Kanal; unbekannt undefined.
gleich('anbieterAus: Netflix, Großschreibung egal', anbieterAus('Netflix'), { platform: 'netflix' })
gleich('anbieterAus: ADN', anbieterAus('ADN'), { platform: 'adn' })
gleich('anbieterAus: Leerzeichen außen werden gekappt', anbieterAus('  Crunchyroll '), { platform: 'crunchyroll' })
gleich('anbieterAus: „Prime Video“ ist primevideo ohne Kanal', anbieterAus('Prime Video'), { platform: 'primevideo' })
gleich('anbieterAus: „Amazon Prime Video“ ebenso', anbieterAus('Amazon Prime Video'), { platform: 'primevideo' })
gleich('anbieterAus: Aniverse ist Prime mit Kanal', anbieterAus('Aniverse'), { platform: 'primevideo', kanal: 'aniverse' })
gleich('anbieterAus: Disney+', anbieterAus('Disney+'), { platform: 'disneyplus' })
gleich('anbieterAus: Pluto TV', anbieterAus('Pluto TV'), { platform: 'plutotv' })
gleich('anbieterAus: unbekannter Anbieter', anbieterAus('Sky'), undefined)
gleich('anbieterAus: leerer Name', anbieterAus(''), undefined)

// ---------------------------------------------------------------- aussagen.ts: zeitAus
// Rückgabe: erste „H:MM Uhr“ als „HH:MM“; ohne das Wort „Uhr“ oder ohne Uhrzeit undefined.
gleich('zeitAus: „Jeden Mittwoch um 19:15 Uhr“', zeitAus('Jeden Mittwoch um 19:15 Uhr'), '19:15')
gleich('zeitAus: einstellige Stunde wird aufgefüllt', zeitAus('um 9:05 Uhr'), '09:05')
gleich('zeitAus: erste Zeit gewinnt', zeitAus('um 7:30 Uhr und 20:00 Uhr'), '07:30')
gleich('zeitAus: „Uhr“ ohne Leerzeichen', zeitAus('19:15Uhr'), '19:15')
gleich('zeitAus: Uhrzeit ohne „Uhr“ zählt nicht', zeitAus('um 19:15 im Programm'), undefined)
gleich('zeitAus: dreistellige Stunde ist keine Uhrzeit', zeitAus('123:45 Uhr'), undefined)
gleich('zeitAus: kein Zeitangabe', zeitAus('Jeden Mittwoch'), undefined)

// ---------------------------------------------------------------- cr-ja-deckung.ts: blockSchluessel
gleich('blockSchluessel: Kennung und Staffel', blockSchluessel('GRDV0019R', 'ST1'), 'GRDV0019R|ST1')
gleich('blockSchluessel: zweite Staffel derselben Kennung', blockSchluessel('GRDV0019R', 'ST2'), 'GRDV0019R|ST2')
gleich('blockSchluessel: ohne Kennung', blockSchluessel(undefined, 'ST1'), undefined)
gleich('blockSchluessel: ohne Staffel', blockSchluessel('GRDV0019R', undefined), undefined)
gleich('blockSchluessel: leere Kennung', blockSchluessel('', 'ST1'), undefined)
gleich('blockSchluessel: leere Staffel', blockSchluessel('GRDV0019R', ''), undefined)
gleich('blockSchluessel: beides fehlt', blockSchluessel(undefined, undefined), undefined)

// ---------------------------------------------------------------- cr-ja-deckung.ts: blockSchluesselMitNull
// Der jüngste Eintrag je Block entscheidet; bei gleichem oder fehlendem Datum reicht ein Null-Eintrag; Blöcke ohne Schlüssel oder ohne Folgen zählen nicht.
const block = (staffelId: string | undefined, folgen: number, deutsch: number): CrStaffel => ({ name: 'B', folgen, kacheln: folgen, deutsch, fremd: 0, staffelId }) as CrStaffel
const serie = (seriesId: string | undefined, geprueftAm: string | undefined, ...staffeln: CrStaffel[]): CrSerie =>
  ({ url: `https://www.crunchyroll.com/series/${seriesId ?? 'X'}`, seriesId, geprueftAm, staffeln }) as CrSerie
const daten = (...serien: CrSerie[]): CrDubData => ({ scrapedAt: '2026-11-20T00:00:00Z', serien })
const schluessel = (d: CrDubData): string[] => [...blockSchluesselMitNull(d)].sort()

gleich('mitNull: derselbe Block in drei Einträgen 1/0 gilt als Null', schluessel(daten(serie('P5', '2026-10-26', block('A', 1, 0)), serie('P5', '2026-10-27', block('A', 1, 0)), serie('P5', '2026-10-28', block('A', 1, 0)))), ['P5|A'])
gleich('mitNull: jüngerer Eintrag mit deutscher Folge hebt das Null auf', schluessel(daten(serie('P5', '2026-10-26', block('A', 1, 0)), serie('P5', '2026-11-16', block('A', 2, 2)))), [])
gleich('mitNull: Reihenfolge der Einträge ist egal (jünger zuerst)', schluessel(daten(serie('P5', '2026-11-16', block('A', 2, 2)), serie('P5', '2026-10-26', block('A', 1, 0)))), [])
gleich('mitNull: älteres Deutsch, jüngeres Null bleibt Null', schluessel(daten(serie('P5', '2026-10-26', block('A', 2, 2)), serie('P5', '2026-11-16', block('A', 2, 0)))), ['P5|A'])
gleich('mitNull: gleiches Datum, Widerspruch (Null zuerst)', schluessel(daten(serie('P5', '2026-11-16', block('A', 1, 0)), serie('P5', '2026-11-16', block('A', 1, 1)))), ['P5|A'])
gleich('mitNull: gleiches Datum, Widerspruch (Deutsch zuerst)', schluessel(daten(serie('P5', '2026-11-16', block('A', 1, 1)), serie('P5', '2026-11-16', block('A', 1, 0)))), ['P5|A'])
gleich('mitNull: gleiches Datum, beide deutsch, kein Null', schluessel(daten(serie('P5', '2026-11-16', block('A', 1, 1)), serie('P5', '2026-11-16', block('A', 2, 2)))), [])
gleich('mitNull: ohne Prüfdatum zählt als ältestes, datierter Eintrag gewinnt', schluessel(daten(serie('P5', undefined, block('A', 1, 0)), serie('P5', '2026-11-16', block('A', 1, 1)))), [])
gleich('mitNull: zwei Einträge ohne Prüfdatum, Widerspruch, Null gilt', schluessel(daten(serie('P5', undefined, block('A', 1, 1)), serie('P5', undefined, block('A', 1, 0)))), ['P5|A'])
gleich('mitNull: Block ohne Folgen zählt nicht', schluessel(daten(serie('P5', '2026-11-16', block('A', 0, 0)))), [])
gleich('mitNull: Block ohne staffelId zählt nicht', schluessel(daten(serie('P5', '2026-11-16', block(undefined, 1, 0)))), [])
gleich('mitNull: Serie ohne Kennung zählt nicht', schluessel(daten(serie(undefined, '2026-11-16', block('A', 1, 0)))), [])
gleich('mitNull: mehrere Blöcke und Kennungen getrennt', schluessel(daten(serie('P5', '2026-11-16', block('A', 1, 0), block('B', 2, 2)), serie('DH', '2026-11-16', block('A', 3, 0)))), ['DH|A', 'P5|A'])
gleich('mitNull: Serie ohne Blockliste', schluessel(daten({ url: 'u', seriesId: 'P5', geprueftAm: '2026-11-16' } as CrSerie)), [])
gleich('mitNull: keine Serien', schluessel(daten()), [])

// ---------------------------------------------------------------- cr-ja-deckung.ts: slotBelegt
// Rückgabe: wahr nur, wenn die Kennung aus der Adresse im Kalender steht und die Serie keinen Null-Block führt.
const eintrag = { time: '18:00', weekday: 2, dates: ['2026-10-14'], rawTitle: 'Dorohedoro' } as CrunchyrollEntry
const kalender = new Map<string, CrunchyrollEntry>([['GRDV0019R', eintrag], ['G6NQ5DWZ6', eintrag]])
const adr = (id: string) => `https://www.crunchyroll.com/de/series/${id}/dorohedoro`
gleich('slotBelegt: im Kalender, kein Null-Block', slotBelegt(adr('GRDV0019R'), kalender, new Set()), true)
gleich('slotBelegt: zweite Kennung im Kalender', slotBelegt(adr('G6NQ5DWZ6'), kalender, new Set()), true)
gleich('slotBelegt: im Kalender, aber Null-Block der Kennung', slotBelegt(adr('GRDV0019R'), kalender, new Set(['GRDV0019R'])), false)
gleich('slotBelegt: Null-Block einer anderen Kennung stört nicht', slotBelegt(adr('GRDV0019R'), kalender, new Set(['G6NQ5DWZ6'])), true)
gleich('slotBelegt: nicht im Kalender', slotBelegt(adr('GXXXXXXXX'), kalender, new Set()), false)
gleich('slotBelegt: Adresse ohne Serienkennung', slotBelegt('https://www.crunchyroll.com/de/watch/GRDV0019R/folge', kalender, new Set()), false)
gleich('slotBelegt: leere Adresse', slotBelegt('', kalender, new Set()), false)
gleich('slotBelegt: leerer Kalender', slotBelegt(adr('GRDV0019R'), new Map(), new Set()), false)

// ---------------------------------------------------------------- adn-folgen.ts: episodeAus
const video = (teil: Partial<AdnVideo> = {}): AdnVideo => ({
  id: 1,
  number: null,
  shortNumber: null,
  releaseDate: '2026-10-14T16:00:00Z',
  languages: ['vde'],
  url: 'https://animationdigitalnetwork.com/de/video/442/47',
  show: { id: 442, title: 'Sword Art Online', originalTitle: null, age: null },
  ...teil,
})
const wann = { date: '2026-10-14', time: '18:00' }
const voll = video({
  shortNumber: '47',
  number: 'Épisode 47',
  season: '3',
  reference: 'swordartonline_tv3_0047',
  order: 140,
  type: 'EPS',
  duration: 1420,
  name: 'Folgentitel',
  title: 'Serie',
  image: 'https://img/1.jpg',
})
gleich('episodeAus: alle Felder übersetzt', episodeAus(voll, wann), {
  date: '2026-10-14',
  time: '18:00',
  episode: 47,
  url: 'https://animationdigitalnetwork.com/de/video/442/47',
  season: '3',
  seasonReference: 'swordartonline_tv3',
  order: 140,
  type: 'EPS',
  duration: 1420,
  title: 'Folgentitel',
  image: 'https://img/1.jpg',
})
gleich('episodeAus: Termin kommt aus dem zweiten Argument', episodeAus(voll, { date: '2027-01-01', time: '00:05' }).date + ' ' + episodeAus(voll, { date: '2027-01-01', time: '00:05' }).time, '2027-01-01 00:05')
gleich('episodeAus: ohne shortNumber zählt die Zahl aus „number“', episodeAus(video({ number: 'Épisode 12' }), wann).episode, 12)
gleich('episodeAus: reine Zahl in „number“', episodeAus(video({ number: '7' }), wann).episode, 7)
gleich('episodeAus: shortNumber geht vor number', episodeAus(video({ shortNumber: '5', number: '99' }), wann).episode, 5)
gleich('episodeAus: weder shortNumber noch number', episodeAus(video(), wann).episode, undefined)
gleich('episodeAus: „number“ ohne Ziffern (OAV)', episodeAus(video({ number: 'OAV' }), wann).episode, undefined)
gleich('episodeAus: shortNumber 0 ist keine Folge', episodeAus(video({ shortNumber: '0' }), wann).episode, undefined)
gleich('episodeAus: shortNumber leer', episodeAus(video({ shortNumber: '' }), wann).episode, undefined)
gleich('episodeAus: leere shortNumber geht nicht auf „number“ zurück', episodeAus(video({ shortNumber: '', number: '9' }), wann).episode, undefined)
gleich('episodeAus: unendliche Zahl ist keine Folge', episodeAus(video({ shortNumber: 'Infinity' }), wann).episode, undefined)
gleich('episodeAus: shortNumber keine Zahl', episodeAus(video({ shortNumber: 'abc' }), wann).episode, undefined)
gleich('episodeAus: shortNumber 1 ist die kleinste Folge', episodeAus(video({ shortNumber: '1' }), wann).episode, 1)
gleich('episodeAus: Referenz ohne Folgenendung bleibt', episodeAus(video({ reference: 'haikyu_s2' }), wann).seasonReference, 'haikyu_s2')
gleich('episodeAus: Referenz nur Endung wird leer, also undefined', episodeAus(video({ reference: '_0047' }), wann).seasonReference, undefined)
gleich('episodeAus: Referenz fehlt', episodeAus(video({ reference: null }), wann).seasonReference, undefined)
gleich('episodeAus: Reihenfolgenummer 0 bleibt 0', episodeAus(video({ order: 0 }), wann).order, 0)
gleich('episodeAus: Reihenfolgenummer null', episodeAus(video({ order: null }), wann).order, undefined)
gleich('episodeAus: Laufzeit 0 bleibt 0', episodeAus(video({ duration: 0 }), wann).duration, 0)
gleich('episodeAus: Laufzeit null', episodeAus(video({ duration: null }), wann).duration, undefined)
gleich('episodeAus: leerer Folgenname fällt auf den Titel zurück', episodeAus(video({ name: '', title: 'Serie' }), wann).title, 'Serie')
gleich('episodeAus: ohne Namen und Titel', episodeAus(video({ name: null, title: null }), wann).title, undefined)
gleich('episodeAus: Staffel, Typ, Bild null', JSON.stringify(episodeAus(video({ season: null, type: null, image: null }), wann)), '{"date":"2026-10-14","time":"18:00","url":"https://animationdigitalnetwork.com/de/video/442/47"}')

// ---------------------------------------------------------------- adn-folgen.ts: toBerlin
// Europe/Berlin: Winterzeit UTC+1, Sommerzeit UTC+2; 2026 springt die Uhr am 29.03. um 01:00 UTC vor und am 25.10. um 01:00 UTC zurück.
gleich('toBerlin: Winterzeit (Januar), +1 Stunde', toBerlin('2026-01-15T11:30:00Z'), { date: '2026-01-15', time: '12:30' })
gleich('toBerlin: Sommerzeit (Juli), +2 Stunden', toBerlin('2026-07-15T11:30:00Z'), { date: '2026-07-15', time: '13:30' })
gleich('toBerlin: eine Minute vor dem Wechsel auf Sommerzeit', toBerlin('2026-03-29T00:59:00Z'), { date: '2026-03-29', time: '01:59' })
gleich('toBerlin: Wechsel auf Sommerzeit, 01:00 UTC wird 03:00', toBerlin('2026-03-29T01:00:00Z'), { date: '2026-03-29', time: '03:00' })
gleich('toBerlin: eine Minute vor dem Wechsel auf Winterzeit', toBerlin('2026-10-25T00:59:00Z'), { date: '2026-10-25', time: '02:59' })
gleich('toBerlin: Wechsel auf Winterzeit, 01:00 UTC wird 02:00', toBerlin('2026-10-25T01:00:00Z'), { date: '2026-10-25', time: '02:00' })
gleich('toBerlin: nach dem Wechsel auf Winterzeit, 01:30 UTC wird 02:30', toBerlin('2026-10-25T01:30:00Z'), { date: '2026-10-25', time: '02:30' })
gleich('toBerlin: Jahreswechsel, 23:30 UTC ist schon Neujahr', toBerlin('2026-12-31T23:30:00Z'), { date: '2027-01-01', time: '00:30' })
gleich('toBerlin: Mitternacht Berlin im Winter', toBerlin('2026-12-31T23:00:00Z'), { date: '2027-01-01', time: '00:00' })
gleich('toBerlin: Mitternacht Berlin im Sommer', toBerlin('2026-07-14T22:00:00Z'), { date: '2026-07-15', time: '00:00' })
gleich('toBerlin: 22:00 UTC im Winter liegt noch vor Mitternacht', toBerlin('2026-12-30T22:00:00Z'), { date: '2026-12-30', time: '23:00' })
gleich('toBerlin: Versatz in der Eingabe wird eingerechnet', toBerlin('2026-07-15T20:00:00+02:00'), { date: '2026-07-15', time: '20:00' })
gleich('toBerlin: Versatz in der Eingabe über den Tag', toBerlin('2026-07-15T23:30:00-05:00'), { date: '2026-07-16', time: '06:30' })
gleich('toBerlin: kein Datum', toBerlin('kein Datum'), undefined)
gleich('toBerlin: leere Eingabe', toBerlin(''), undefined)

// ---------------------------------------------------------------- adn-folgen.ts: sortiereFolgen
// Reihenfolge: Staffel (Text), dann order, dann Datum, dann Folgennummer; sortiert wird an Ort und Stelle, Rückgabe undefined.
const ep = (url: string, teil: Partial<AdnEpisode>): AdnEpisode => ({ date: '2026-10-01', time: '18:00', url, ...teil })
const reihe = (liste: AdnEpisode[]): string => {
  sortiereFolgen(liste)
  return liste.map((e) => e.url).join(',')
}
gleich('sortiereFolgen: Staffel vor allem anderen', reihe([ep('s2', { season: '2', order: 1, date: '2026-01-01', episode: 1 }), ep('s1', { season: '1', order: 9, date: '2026-12-01', episode: 9 })]), 's1,s2')
gleich('sortiereFolgen: ohne Staffel zuerst', reihe([ep('mit', { season: '1' }), ep('ohne', {})]), 'ohne,mit')
gleich('sortiereFolgen: gleiche Staffel, order entscheidet vor Datum', reihe([ep('o5', { season: '1', order: 5, date: '2026-01-01' }), ep('o3', { season: '1', order: 3, date: '2026-12-01' })]), 'o3,o5')
gleich('sortiereFolgen: fehlende order zählt als 0', reihe([ep('o1', { order: 1 }), ep('ohne', {})]), 'ohne,o1')
gleich('sortiereFolgen: gleiche order, Datum entscheidet vor Folgennummer', reihe([ep('spaet', { order: 1, date: '2026-11-01', episode: 1 }), ep('frueh', { order: 1, date: '2026-10-01', episode: 9 })]), 'frueh,spaet')
gleich('sortiereFolgen: gleiches Datum, Folgennummer entscheidet', reihe([ep('f7', { episode: 7 }), ep('f2', { episode: 2 })]), 'f2,f7')
gleich('sortiereFolgen: fehlende Folgennummer zählt als 0', reihe([ep('f1', { episode: 1 }), ep('ohne', {})]), 'ohne,f1')
gleich('sortiereFolgen: leere Liste', reihe([]), '')
const liste = [ep('b', { episode: 2 }), ep('a', { episode: 1 })]
gleich('sortiereFolgen: Rückgabe undefined', sortiereFolgen(liste), undefined)
gleich('sortiereFolgen: dieselbe Liste ist danach geordnet', liste.map((e) => e.url), ['a', 'b'])

// ---------------------------------------------------------------- anisearch-katalog-merkmale.ts: gleicheGesamtlaufzeit
// Rückgabe: Folgen × Länge beider Seiten gleich und alle vier Zahlen vorhanden und ungleich 0.
const kt = (teil: Partial<KatalogTitel> = {}): KatalogTitel => ({ id: 1, namen: ['Dorohedoro'], format: 'TV', jahr: 2026, folgen: 26, dauer: 21, ...teil })
const as = (teil: Partial<AsEintrag> = {}): AsEintrag => ({ f: 78, min: 7, ...teil })
gleich('gesamtlaufzeit: 26 × 21 gleich 78 × 7', gleicheGesamtlaufzeit(kt(), as()), true)
gleich('gesamtlaufzeit: 12 × 24 gleich 24 × 12', gleicheGesamtlaufzeit(kt({ folgen: 12, dauer: 24 }), as({ f: 24, min: 12 })), true)
gleich('gesamtlaufzeit: 26 × 21 gegen 78 × 8', gleicheGesamtlaufzeit(kt(), as({ min: 8 })), false)
gleich('gesamtlaufzeit: 26 × 21 gegen 77 × 7', gleicheGesamtlaufzeit(kt(), as({ f: 77 })), false)
gleich('gesamtlaufzeit: Folgen fehlen (AniList)', gleicheGesamtlaufzeit(kt({ folgen: null }), as()), false)
gleich('gesamtlaufzeit: Länge fehlt (AniList)', gleicheGesamtlaufzeit(kt({ dauer: undefined }), as()), false)
gleich('gesamtlaufzeit: Folgen fehlen (aniSearch)', gleicheGesamtlaufzeit(kt(), as({ f: undefined })), false)
gleich('gesamtlaufzeit: Länge fehlt (aniSearch)', gleicheGesamtlaufzeit(kt(), as({ min: undefined })), false)
gleich('gesamtlaufzeit: beide Seiten 0 × 0 sind keine Gleichheit', gleicheGesamtlaufzeit(kt({ folgen: 0, dauer: 24 }), as({ f: 24, min: 0 })), false)
gleich('gesamtlaufzeit: Länge 0 auf beiden Seiten', gleicheGesamtlaufzeit(kt({ dauer: 0 }), as({ min: 0 })), false)

// ---------------------------------------------------------------- anisearch-katalog-merkmale.ts: belegGrund
// Rückgabe: Begründungstext des ersten zutreffenden Falls (Reihenfolge wie im Code), sonst undefined; fremde MAL-Kennung schließt alles aus.
const T = (teil: Partial<AsTitel> = {}): AsTitel => ({ id: 5, jahr: 2026, namen: ['Ganz anderer Name'], ...teil })
const C = (gleicherName: boolean): Kandidat => ({ asId: 5, wert: 9, gleicherName })
const P = (teil: { k?: Partial<KatalogTitel>; e?: Partial<AsEintrag> | null; c?: boolean; t?: Partial<AsTitel>; formatOk?: boolean; heuteJahr?: number }): Pruefling => ({
  k: kt({ namen: ['Dorohedoro Season Two'], folgen: 12, dauer: 24, start: '2026-10-01', ende: '2026-12-24', mal: 100, ...teil.k }),
  c: C(teil.c ?? true),
  t: T(teil.t),
  e: teil.e === null ? undefined : { y: 2026, f: 12, mal: 100, von: '2026-10-01', bis: '2026-12-24', min: 24, ...teil.e },
  formatOk: teil.formatOk ?? true,
  heuteJahr: teil.heuteJahr ?? 2026,
})
const G1 = 'Starttag, Folgenlänge und Name gleich'
const G2 = 'Starttag und Gesamtlaufzeit (Folgen × Länge) gleich, Name gleich'
const G3 = 'Start- und Endtag gleich, Name gleich'
const G4 = 'Name, Folgenlänge und Folgenzahl gleich, Jahr fehlt'
const G5 = 'Name gleich, beide ohne gesichertes Jahr'
// Fall 1
gleich('belegGrund 1: Starttag, Länge, gleicher Name', belegGrund(P({})), G1)
gleich('belegGrund 1: Länge eine Minute daneben ab zehn Minuten', belegGrund(P({ e: { min: 25 } })), G1)
gleich('belegGrund 1: Name über gemeinsamen Namensteil, nicht gleicher Name', belegGrund(P({ c: false, k: { namen: ['Sword Art Online Alicization'] }, t: { namen: ['Sword Art Online: Alicization (TV)'] } })), G1)
gleich('belegGrund 1: Format, Jahr und Folgenzahl dürfen abweichen', belegGrund(P({ formatOk: false, e: { y: 2019, f: 24 } })), G1)
gleich('belegGrund 1: Name fremd, Tag und Länge allein reichen nicht', belegGrund(P({ c: false })), undefined)
gleich('belegGrund 1: Namensteil genau 9 Zeichen reicht nicht', belegGrund(P({ c: false, t: { namen: ['xdorohedorx'] } })), undefined)
gleich('belegGrund 1: Namensteil genau 10 Zeichen reicht', belegGrund(P({ c: false, t: { namen: ['xdorohedorox'] } })), G1)
gleich('belegGrund 1: Tag anders, Fall greift nicht', belegGrund(P({ e: { von: '2026-10-02', bis: '2026-12-25' }, c: false })), undefined)
gleich('belegGrund 1: Länge zwei Minuten daneben, Fall greift nicht', belegGrund(P({ e: { min: 26, bis: '2026-12-25' }, c: false })), undefined)
// Fall 2
gleich('belegGrund 2: Starttag, Gesamtlaufzeit 26 × 21 = 78 × 7', belegGrund(P({ k: { folgen: 26, dauer: 21 }, e: { f: 78, min: 7 } })), G2)
gleich('belegGrund 2: Starttag, Gesamtlaufzeit 12 × 24 = 24 × 12', belegGrund(P({ e: { f: 24, min: 12 } })), G2)
gleich('belegGrund 2: Name über Namensteil', belegGrund(P({ c: false, k: { namen: ['Sword Art Online Alicization'] }, t: { namen: ['Sword Art Online: Alicization (TV)'] }, e: { f: 24, min: 12 } })), G2)
gleich('belegGrund 2: Gesamtlaufzeit anders, Endtag trägt Fall 3', belegGrund(P({ e: { f: 25, min: 12 } })), G3)
// Fall 3
gleich('belegGrund 3: Start- und Endtag gleich', belegGrund(P({ e: { min: 12, f: 13 } })), G3)
gleich('belegGrund 3: Name über Namensteil', belegGrund(P({ c: false, k: { namen: ['Sword Art Online Alicization'] }, t: { namen: ['Sword Art Online: Alicization (TV)'] }, e: { min: 12, f: 13 } })), G3)
gleich('belegGrund 3: Endtag anders, kein Beleg', belegGrund(P({ e: { min: 12, f: 13, bis: '2026-12-31' } })), undefined)
gleich('belegGrund 3: Endtag unbekannt (-00), kein Beleg', belegGrund(P({ e: { min: 12, f: 13, bis: '2026-12-00' } })), undefined)
gleich('belegGrund 3: Name fremd, kein Beleg', belegGrund(P({ c: false, e: { min: 12, f: 13 } })), undefined)
// Fall 4 und 5 (kein Starttag)
const OHNE_TAG = { start: undefined, ende: undefined } as Partial<KatalogTitel>
gleich('belegGrund 4: Name, Länge, Folgenzahl, Jahr fehlt (AniList)', belegGrund(P({ k: { ...OHNE_TAG, jahr: null } })), G4)
gleich('belegGrund 4: Jahr aus aniSearch ein Platzhalter (2040 > 2026 + 2)', belegGrund(P({ k: OHNE_TAG, e: { y: 2040 } })), G4)
gleich('belegGrund 4: Jahr genau heuteJahr + 3 zählt als Platzhalter', belegGrund(P({ k: { ...OHNE_TAG, jahr: 2029 } })), G4)
gleich('belegGrund 4: Jahr genau heuteJahr + 2 zählt, kein Beleg', belegGrund(P({ k: { ...OHNE_TAG, jahr: 2028 } })), undefined)
gleich('belegGrund 4: beide Jahre gesichert, kein Beleg', belegGrund(P({ k: OHNE_TAG })), undefined)
gleich('belegGrund 4: Folgenzahl verschieden, Jahr fehlt, kein Beleg', belegGrund(P({ k: { ...OHNE_TAG, jahr: null }, e: { f: 24 } })), undefined)
gleich('belegGrund 4: Name fremd, kein Beleg', belegGrund(P({ c: false, k: { ...OHNE_TAG, jahr: null } })), undefined)
gleich('belegGrund 5: Name gleich, beide Jahre Platzhalter, Länge unbekannt', belegGrund(P({ k: { ...OHNE_TAG, jahr: 2031, dauer: undefined }, e: { y: 2035, min: undefined } })), G5)
gleich('belegGrund 5: beide Jahre fehlen', belegGrund(P({ k: { ...OHNE_TAG, jahr: null, dauer: undefined }, e: { y: undefined, min: undefined } })), G5)
gleich('belegGrund 5: Folgenzahl auf einer Seite unbekannt ist verträglich', belegGrund(P({ k: { ...OHNE_TAG, jahr: null, dauer: undefined, folgen: null }, e: { y: undefined, min: undefined } })), G5)
gleich('belegGrund 5: Format unverträglich, kein Beleg', belegGrund(P({ formatOk: false, k: { ...OHNE_TAG, jahr: null, dauer: undefined }, e: { y: undefined, min: undefined } })), undefined)
gleich('belegGrund 5: Folgenzahlen verschieden, kein Beleg', belegGrund(P({ k: { ...OHNE_TAG, jahr: null, dauer: undefined }, e: { y: undefined, min: undefined, f: 24 } })), undefined)
gleich('belegGrund 5: nur ein Jahr ein Platzhalter, kein Beleg', belegGrund(P({ k: { ...OHNE_TAG, jahr: null, dauer: undefined }, e: { y: 2026, min: undefined } })), undefined)
// Je Teilbedingung ein Fall, in dem nur sie entscheidet
gleich('belegGrund 1: nur der Starttag fehlt (Name, Länge gleich, Jahre gesichert)', belegGrund(P({ e: { von: '2026-10-02', bis: '2026-12-25' } })), undefined)
gleich('belegGrund 1: nur die Länge fehlt (zwei Minuten daneben, Endtag anders)', belegGrund(P({ e: { min: 26, bis: '2026-12-25' } })), undefined)
gleich('belegGrund 2: nur der Starttag fehlt (Gesamtlaufzeit und Name gleich)', belegGrund(P({ e: { von: '2026-10-02', bis: '2026-12-25', f: 24, min: 12 } })), undefined)
gleich('belegGrund 2: nur der Name fehlt (Starttag und Gesamtlaufzeit gleich)', belegGrund(P({ c: false, e: { f: 24, min: 12, bis: '2026-12-25' } })), undefined)
gleich('belegGrund 3: nur der Starttag fehlt (Endtag und Name gleich)', belegGrund(P({ e: { von: '2026-10-02', min: 12, f: 13 } })), undefined)
gleich('belegGrund 4: nur die Länge fehlt (Name, Folgenzahl, Jahr fehlt)', belegGrund(P({ k: { ...OHNE_TAG, jahr: null }, e: { min: 12 } })), undefined)
gleich('belegGrund 4: Folgenzahl 0 auf beiden Seiten ist keine Folgenzahl', belegGrund(P({ k: { ...OHNE_TAG, jahr: null, folgen: 0 }, e: { f: 0 } })), undefined)
const OHNE_JAHR_LAENGE = { ...OHNE_TAG, jahr: null, dauer: undefined } as Partial<KatalogTitel>
gleich('belegGrund 5: nur der Name fehlt', belegGrund(P({ c: false, k: OHNE_JAHR_LAENGE, e: { y: undefined, min: undefined } })), undefined)
gleich('belegGrund 5: nur das Jahr von AniList gesichert', belegGrund(P({ k: { ...OHNE_JAHR_LAENGE, jahr: 2026 }, e: { y: undefined, min: undefined } })), undefined)
gleich('belegGrund 5: Folgenzahl von aniSearch unbekannt ist verträglich', belegGrund(P({ k: OHNE_JAHR_LAENGE, e: { y: undefined, min: undefined, f: undefined } })), G5)
// Vorrang und Ausschluss
gleich('belegGrund: Fall 1 geht vor Fall 2 und 3', belegGrund(P({ e: { f: 12 } })), G1)
gleich('belegGrund: Fall 2 geht vor Fall 3', belegGrund(P({ e: { f: 24, min: 12 } })), G2)
gleich('belegGrund: ohne aniSearch-Eintrag', belegGrund(P({ e: null })), undefined)
gleich('belegGrund: andere MAL-Kennung schließt aus, trotz Treffern', belegGrund(P({ e: { mal: 200 } })), undefined)
gleich('belegGrund: gleiche MAL-Kennung schließt nicht aus', belegGrund(P({ e: { mal: 100 } })), G1)
gleich('belegGrund: MAL nur auf Katalogseite ist kein Einspruch', belegGrund(P({ e: { mal: undefined } })), G1)
gleich('belegGrund: MAL nur auf aniSearch-Seite ist kein Einspruch', belegGrund(P({ k: { mal: undefined }, e: { mal: 200 } })), G1)

// ---------------------------------------------------------------- anisearch-katalog-merkmale.ts: widerlegtGrund
// Rückgabe: Text bei anderer MAL-Kennung, oder wenn Starttag UND Länge „anders“ sind und die Gesamtlaufzeit nicht gleicht; sonst undefined.
const W = (k: Partial<KatalogTitel>, e: Partial<AsEintrag> | undefined) => widerlegtGrund(kt({ folgen: 12, dauer: 24, start: '2026-10-01', mal: 100, ...k }), e === undefined ? undefined : { f: 12, mal: 100, von: '2026-10-08', min: 12, ...e })
gleich('widerlegt: andere MAL-Kennung', W({}, { mal: 200 }), 'MAL 200 statt 100')
gleich('widerlegt: andere MAL-Kennung, zweites Paar', W({ mal: 7 }, { mal: 8 }), 'MAL 8 statt 7')
gleich('widerlegt: MAL-Einspruch geht dem Rest vor (Tag und Länge gleich)', W({}, { mal: 200, von: '2026-10-01', min: 24 }), 'MAL 200 statt 100')
gleich('widerlegt: anderer Starttag und andere Länge', W({}, {}), 'Starttag 2026-10-08 statt 2026-10-01 und 12 statt 24 Minuten')
gleich('widerlegt: zweites Paar anderer Tag und Länge', W({ start: '2026-04-03', dauer: 30 }, { von: '2026-04-10', min: 25 }), 'Starttag 2026-04-10 statt 2026-04-03 und 25 statt 30 Minuten')
gleich('widerlegt: gleiche Gesamtlaufzeit hebt es auf (12 × 24 = 24 × 12)', W({}, { f: 24 }), undefined)
gleich('widerlegt: Starttag gleich, nur Länge anders', W({}, { von: '2026-10-01' }), undefined)
gleich('widerlegt: Länge gleich, nur Starttag anders', W({}, { min: 24 }), undefined)
gleich('widerlegt: Länge eine Minute daneben gilt als gleich', W({}, { min: 25 }), undefined)
gleich('widerlegt: Starttag offen (nur Monat)', W({}, { von: '2026-10' }), undefined)
gleich('widerlegt: Starttag aniSearch unbekannt (-00)', W({}, { von: '2026-10-00' }), undefined)
gleich('widerlegt: Länge aniSearch unbekannt', W({}, { min: undefined }), undefined)
gleich('widerlegt: Länge AniList unbekannt', W({ dauer: undefined }, {}), undefined)
gleich('widerlegt: MAL nur auf einer Seite, Tag und Länge anders', W({ mal: undefined }, {}), 'Starttag 2026-10-08 statt 2026-10-01 und 12 statt 24 Minuten')
gleich('widerlegt: MAL nur auf Katalogseite, Tag und Länge gleich', W({}, { mal: undefined, von: '2026-10-01', min: 24 }), undefined)
gleich('widerlegt: ohne aniSearch-Eintrag', W({}, undefined), undefined)

if (fehler.length) {
  console.error(`check-lib-direkt-g: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-g: monatAus, anbieterAus, zeitAus, blockSchluessel, blockSchluesselMitNull, slotBelegt, episodeAus, toBerlin, sortiereFolgen, gleicheGesamtlaufzeit, belegGrund, widerlegtGrund.')
