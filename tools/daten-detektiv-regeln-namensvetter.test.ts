/**
 * Seiten-Detektiv, DD-63 (`regeln-seite-namensvetter.ts`): Fixture-Bestand, kein Netz. Der Anlass ist nachgestellt: „Recess“ (1976) mit Disney+ von „Recess“ (1997).
 */
import assert from 'node:assert/strict'
import { anbieterVomNamensvetter } from './daten-detektiv/regeln-seite-namensvetter.ts'
import { regelnSeite } from './daten-detektiv/seiten-liste.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { berlinToUtc } from '../shared/time.ts'
import type { Title, WatchLink } from '../shared/types.ts'
import { festeUhr } from './feste-uhr.ts'

const HEUTE = '2026-12-26'
festeUhr('2026-12-26T11:00:00Z')
const titel = (id: number, titleEn: string, jpYear: number | undefined, wege: Record<string, string>, mehr: Partial<Title> = {}): Title =>
  ({ id, slug: `t${Math.abs(id)}`, titleEn, format: 'TV', jpYear, episodes: 6, dubConfidence: 'low', genres: [], keywords: [], streams: Object.entries(wege).map(([platform, url]) => ({ platform, url })), ...mehr }) as unknown as Title
const kauf = (name: string, url: string, kind: WatchLink['kind'] = 'stream') => ({ name, url, kind }) as WatchLink
const bestand = (titles: Title[], cartoons: Title[] = []): Bestand =>
  ({ titles, cartoons, releases: [], events: [], ohneSynchro: [], franchises: {}, news: [], heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00') }) as unknown as Bestand
const funde = (...cartoons: Title[]): string[] => anbieterVomNamensvetter(bestand([], cartoons)).treffer.map((t) => t.schluessel)
const DISNEY = 'https://www.disneyplus.com/browse/entity-900103'
const neu = (mehr: Partial<Title> = {}) => titel(-900103, 'Pause Fixture', 1997, { disneyplus: DISNEY, netflix: 'https://www.netflix.com/title/900103' }, { titleDe: 'Große Pause Fixture', ...mehr })

{
  /* Der Fund steht zwischen zwei gleichnamigen: 1998 teilt keinen Anbieter, 1997 schon. Ein Anime zählt so wie ein Cartoon. */
  const r = anbieterVomNamensvetter(bestand([titel(900102, 'Pause Fixture', 1998, { wow: '' })], [titel(-900101, 'Pause Fixture', 1976, { disneyplus: '' }), neu()]))
  assert.deepEqual([r.id, r.name, r.folge], ['DD-63', 'Anbieter eines gleichnamigen Titels aus einem anderen Jahr', 'Besucher sucht eine alte Serie bei einem Anbieter, der nur die neue hat'])
  assert.deepEqual(r.treffer, [{ schluessel: '-900101|-900103', text: 'Pause Fixture (1976, 6 Fg.) nennt nur Anbieter des gleichnamigen Titels von 1997, ohne eigene Adresse: Disney+', ort: '/t/t900101/' }])
  assert.equal(r.geprueft, 2, 'Nenner: Paare gleichen Namens mit mindestens fünf Jahren Abstand (1997 und 1998 sind keins)')
}
{
  const anime = anbieterVomNamensvetter(bestand([titel(900104, 'Große Pause Fixture', 2015, { netflix: '' })], [neu()]))
  assert.deepEqual(anime.treffer.map((t) => t.schluessel), ['900104|-900103'], 'der deutsche Name zählt, und der jüngere Titel kann der falsche sein')
}
{
  /* Gegenfälle: Jeder hat nur einen Unterschied zum Fund. */
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', 1976, { disneyplus: 'https://www.disneyplus.com/browse/entity-900101' }), neu()), [], 'eigene Adresse')
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', 1976, { disneyplus: '', joyn: '' }), neu()), [], 'ein Anbieter, den der andere nicht hat: eigene Liste')
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', 1976, {}), neu()), [], 'ohne Weg kein Fund')
  assert.deepEqual(funde(titel(-900101, 'Pausen Fixture', 1976, { disneyplus: '' }), neu()), [], 'anderer Name')
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', undefined, { disneyplus: '' }), neu()), [], 'ohne Jahr keine Aussage')
  assert.deepEqual([funde(titel(-900101, 'Pause Fixture', 1993, { disneyplus: '' }), neu()), funde(titel(-900101, 'Pause Fixture', 1992, { disneyplus: '' }), neu())], [[], ['-900101|-900103']], 'vier Jahre nicht, fünf schon')
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', 1976, { disneyplus: '' }, { franchiseId: 7 }), neu({ franchiseId: 7 })), [], 'eine Reihe teilt sich die Serienseite')
  assert.deepEqual(funde(titel(-900101, 'Pause Fixture', 1976, { disneyplus: '' }, { franchiseId: 7 }), neu({ franchiseId: 8 })), ['-900101|-900103'], 'zwei Reihen nicht')
}
{
  /* Dieselbe Adresse an beiden: gemeldet wird das Paar einmal, am älteren Titel. Auch ein Bezugsweg zählt, ein Disc-Händler nicht. */
  const plex = [kauf('Plex', 'https://watch.plex.tv/show/fixture')]
  assert.deepEqual(funde(titel(-900112, 'Blitz Fixture', 1996, {}, { watchLinks: plex }), titel(-900111, 'Blitz Fixture', 1979, {}, { watchLinks: plex })), ['-900111|-900112'])
  const handel = [kauf('Thalia', 'https://www.thalia.de/x', 'buy')]
  assert.deepEqual(funde(titel(-900112, 'Blitz Fixture', 1996, {}, { watchLinks: handel }), titel(-900111, 'Blitz Fixture', 1979, {}, { watchLinks: handel })), [])
}
assert.ok(regelnSeite(bestand([])).some((r) => r.id === 'DD-63'), 'läuft täglich mit')
assert.equal(EINSTUFUNG['DD-63']?.empfehlung, 'nein')
console.log('daten-detektiv-regeln-namensvetter: ok')
