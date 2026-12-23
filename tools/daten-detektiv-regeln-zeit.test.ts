/**
 * Seiten-Detektiv, zweiter Rundgang (DD-48, DD-49, `regeln-seite-zeit.ts`): Fixture-Bestand, feste Uhr. Die Antworten rechnen die echten Funktionen
 * der Oberfläche. Je Regel ein Fall mit Fund und Gegenfälle ohne, dazu die Grenzen der Zeitpunkte.
 */
import assert from 'node:assert/strict'
import { expandEvents } from '../shared/logic.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import type { KartenHtml } from './daten-detektiv/regeln-seite-meldungen.ts'
import { nachNaechstemTermin, umschaltPunkte, verpasstBeimErscheinen, tageszeiten, verpasstImTageslauf, widerspruchNachDemTermin } from './daten-detektiv/regeln-seite-zeit.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { regelnSeite } from './daten-detektiv/seiten-liste.ts'
import { festeUhr } from './feste-uhr.ts'

const HEUTE = '2026-12-22'
festeUhr('2026-12-22T11:00:00Z')
const JETZT = berlinToUtc(HEUTE, '12:00')

const termin = (titleId: number, date: string, time?: string): ReleaseEvent => ({ titleId, date, time }) as ReleaseEvent
const kurz = (punkte: ReturnType<typeof umschaltPunkte>) => punkte.map((p) => [p.jetzt.toISOString(), [...p.titel]])

// ---- Zeitpunkte nach dem Erscheinen: heute und morgen, nur Zukunft ----
assert.deepEqual(
  kurz(umschaltPunkte([
    termin(1, '2026-12-21', '17:00'), termin(2, HEUTE, '11:58'), termin(3, HEUTE, '11:59'), termin(4, HEUTE, '17:00'), termin(5, '2026-12-23'), termin(6, '2026-12-24'), termin(7, HEUTE, '17:00'),
  ], JETZT)),
  [['2026-12-22T16:01:00.000Z', [4, 7]], ['2026-12-22T23:01:00.000Z', [5]]],
  'Gestern, Vergangenes (auch eine Minute danach = jetzt) und übermorgen nicht; ohne Uhrzeit 00:01 Berlin; gleiche Zeit ein Punkt',
)

// ---- Zeitpunkte nach dem nächsten Termin: Mittag danach, höchstens 14 Tage voraus, je Titel nur der früheste ----
assert.deepEqual(
  kurz(nachNaechstemTermin([
    termin(1, HEUTE), termin(2, '2027-01-05'), termin(3, '2027-01-06'), termin(4, '2026-12-30'), termin(4, '2026-12-26'), termin(5, '2026-12-23'),
  ], JETZT)),
  [['2026-12-24T11:00:00.000Z', [5]], ['2026-12-27T11:00:00.000Z', [4]], ['2027-01-06T11:00:00.000Z', [2]]],
  'heute nicht, Tag 14 noch, Tag 15 nicht; auch über den Jahreswechsel',
)

const weg = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/X', dub: true, zugang: 'abo', ...extra }) as StreamLink
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, titleDe: `Name ${id}`, format: 'TV', jpYear: 2015, jpEnd: '2015-12-20', episodes: 12, dubConfidence: 'high', genres: [], keywords: [], streams: [weg()], ...extra }) as unknown as Title
const release = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: `Termin ${titleId}`, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: tag, time: '17:00', episodeCount: 12 }, year: Number(tag.slice(0, 4)), sources: ['https://www.anime2you.de/x/'], ...extra }) as Release

const leer = { titles: [], ohneSynchro: [], cartoons: [], releases: [], events: [], franchises: {}, news: [] }
const bestand = (titles: Title[], releases: Release[]): Bestand => ({ ...leer, heute: HEUTE, jetzt: JETZT, titles, releases, events: releases.flatMap((r) => expandEvents(r)) }) as unknown as Bestand

// ---- DD-48: „Verpasst?“ kurz nach dem Erscheinen ----
{
  /* Die Karte zählt bis heute richtig (die Zahl der Folge), ab 17:00 eine zu viel: nur der gestellte Zeitpunkt zeigt es. */
  const laeuft = titel(900001, { jpYear: 2026, jpEnd: undefined })
  const spaeter = titel(900002, { jpYear: 2026, jpEnd: undefined })
  const releases = [release('a', 900001, '2026-12-08'), release('b', 900002, '2026-12-10')]
  const karte = (abFolge: number): KartenHtml => (e) => {
    const n = e.allesGesehen >= abFolge ? e.allesGesehen + 1 : e.allesGesehen
    return `<b>${translate('verpasst.vonGesamt', { n })}</b>`
  }
  const b = bestand([laeuft, spaeter], releases)
  const r = verpasstBeimErscheinen(b, karte(3))
  assert.deepEqual([r.id, r.name, r.folge], ['DD-48', 'Nach dem nächsten Erscheinen zählt „Verpasst?“ anders als das Panel', 'Favorit liest „9 von 9 verpasst“, das Panel „8 Folgen erschienen“'])
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['DD-44|900001'], 'heute 17:00 erscheint Folge 3; der andere Titel erscheint erst übermorgen')
  assert.match(r.treffer[0]!.text, /„von 4“, das Panel nennt 3 Folgen \(Stand 22\.12\. 17:01\)$/)
  assert.equal(r.treffer[0]!.ort, '/t/t900001/')
  assert.equal(r.geprueft, 1, 'nur die Titel des Zeitpunkts')
  assert.equal(verpasstBeimErscheinen(b, karte(99)).treffer.length, 0, 'zählt die Karte wie das Panel: kein Fund')
  assert.equal(verpasstBeimErscheinen(b, karte(1)).treffer.length, 0, 'widerspricht sie schon heute, meldet DD-44 es selbst')
  assert.equal(verpasstBeimErscheinen(bestand([laeuft], []), karte(1)).geprueft, 0, 'ohne Termine nichts zu prüfen')
}

// ---- DD-49: Wiederholung macht eine fertige Serie wieder „laufend“ ----
{
  /* Zwei Anbieter führen die Folgen nur in Teilen belegt: Die Wiederholung zählt als Sendeplan, die Pille bleibt bei ihrer Spanne. */
  const fertig = titel(900011, { streams: [weg({ dubRanges: [{ from: 1, to: 10, dub: true }] }), weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1', dubRanges: [{ from: 11, to: 12, dub: true }] })] })
  const wdh = release('w', 900011, '2026-12-24', { platform: 'joyn', schedule: { firstEpisodeDate: '2026-12-24', episodeCount: 12 } })
  const b = bestand([fertig], [wdh])
  const r = widerspruchNachDemTermin(b)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-49', 'Nach dem nächsten Termin widersprechen sich Kasten, Pille und Datenbank', 'Besucher sieht eine fertige Serie plötzlich als „1 von 11 Folgen“'])
  const schluessel = r.treffer.map((t) => t.schluessel).sort()
  assert.ok(schluessel.includes('DD-41|900011|crunchyroll'), `Pille gegen Kasten am Tag danach: ${schluessel.join(', ')}`)
  assert.match(r.treffer.find((t) => t.schluessel.startsWith('DD-41'))!.text, /\(Stand 25\.12\. 12:00\)$/)
  assert.ok(r.geprueft > 0)
  /* Gegenfall: ohne künftigen Termin gibt es keinen Zeitpunkt. */
  assert.equal(widerspruchNachDemTermin(bestand([fertig], [])).treffer.length, 0)
  /* Eine laufende Serie mit Wochentakt bleibt stimmig. */
  const laufend = titel(900012, { jpYear: 2026, jpEnd: undefined })
  assert.deepEqual(widerspruchNachDemTermin(bestand([laufend], [release('l', 900012, '2026-12-10')])).treffer, [])
}

// ---- DD-57: „Verpasst?“ zu mehreren Uhrzeiten eines Tages, über den ganzen Bestand ----
{
  const mitUhrzeit = titel(900021, { jpYear: 2026, jpEnd: undefined })
  const ohneTermin = titel(900022)
  const b = bestand([mitUhrzeit, ohneTermin], [release('t', 900021, '2026-12-08')])
  assert.deepEqual(tageszeiten(b).map((p) => [p.jetzt.toISOString(), [...p.titel]]), [
    ['2026-12-21T23:01:00.000Z', [900021, 900022]],
    ['2026-12-22T11:00:00.000Z', [900021, 900022]],
    ['2026-12-22T17:00:00.000Z', [900021, 900022]],
    ['2026-12-22T22:59:00.000Z', [900021, 900022]],
  ])
  /* Eine Karte, die erst ab der dritten Folge zu viel zählt: heute 12:00 stimmt sie, um 18:00 (Folge 3 seit 17:00) nicht mehr. */
  const karte: KartenHtml = (e) => `<b>${translate('verpasst.vonGesamt', { n: e.allesGesehen >= 3 ? e.allesGesehen + 1 : e.allesGesehen })}</b>`
  const r = verpasstImTageslauf(b, karte)
  assert.deepEqual([r.id, r.name, r.folge], ['DD-57', 'Im Lauf des Tages zählt „Verpasst?“ anders als das Panel', 'Favorit liest „13 von 13 verpasst“, das Panel „12 von 13 erschienen“'])
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['DD-44|900021'])
  assert.match(r.treffer[0]!.text, /\(Stand 22\.12\. 18:00\)$/)
  /* Die echte Karte zählt wie das Panel, auch bei einem Termin ohne Uhrzeit heute. */
  const ohneUhr = release('o', 900021, '2026-12-08', { platform: 'netflix', schedule: { firstEpisodeDate: '2026-12-08', episodeCount: 12 } })
  assert.deepEqual(verpasstImTageslauf(bestand([mitUhrzeit], [ohneUhr])).treffer, [])
}

// ---- Liste und Einstufung ----
{
  const ids = regelnSeite(bestand([], [])).map((r) => r.id)
  assert.ok(ids.includes('DD-48') && ids.includes('DD-49') && ids.includes('DD-57'), 'die Regeln laufen täglich')
  assert.equal(EINSTUFUNG['DD-48']?.empfehlung, 'nein')
  assert.equal(EINSTUFUNG['DD-49']?.empfehlung, 'nein')
}

console.log('daten-detektiv-regeln-zeit: ok')
