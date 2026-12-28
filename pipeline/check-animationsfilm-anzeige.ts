/**
 * Westliche Animationsfilme auf der Seite: Titelform, Ton, Kinotermin, Teilen-Seite, alter Film in einer Meldung.
 * Eingaben sind erfunden, kein Bestand.
 */
import { baueFilmTitel, filmKinoReleases, filmTitel, kinostartVon, vergibSeiten } from './bau/animationsfilme.ts'
import { releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { filmeOhnePlakat, kernOhneCover } from './lib/kern-ohne-cover.ts'
import { imBau } from '../web/src/lib/daten-adresse.ts'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Title } from '../shared/types.ts'
import { animeFilmIndex } from './lib/animationsfilm-zwilling.ts'
import type { FilmRoh } from './lib/animationsfilm-roh.ts'
import { filmKennung } from '../shared/film-kennung.ts'
import { synchroBelegt } from '../shared/titles.ts'
import { seitenTitel } from '../shared/seiten-titel.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

const HEUTE = '2026-12-25'
const film = (o: Partial<FilmRoh> = {}): FilmRoh => ({
  id: filmKennung(900001),
  tmdbId: 900001,
  titleOrig: 'The Test Film',
  titleDe: 'Der Testfilm',
  sprache: 'en',
  jahr: 2020,
  start: '2020-03-01',
  laufzeit: 90,
  genres: ['Animation'],
  anbieterDe: ['Netflix', 'Apple TV Store'],
  land: ['US'],
  studios: ['Studio'],
  stimmen: 500,
  bewertung: 7,
  cover: '/a.jpg',
  geholtAm: HEUTE,
  ...o,
})

console.log('Titel:')
const t = filmTitel(film({ jw: [{ anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1', de: true }] }), HEUTE)
pruefe('Film mit Format MOVIE, Laufzeit, Schlagwort Cartoon', t.format === 'MOVIE' && t.runtimeMin === 90 && t.keywords.includes('Cartoon') && t.westlich === true)
pruefe('Adresse nur aus JustWatch, nie dub bei fremder Originalsprache', t.streams.length === 1 && t.streams[0]!.url === 'https://www.netflix.com/title/1' && t.streams[0]!.dub === undefined)
const suche = filmTitel(film({ jw: [{ anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/search?q=test' }] }), HEUTE)
pruefe('Eine Suchadresse wird nie verlinkt', suche.streams[0]!.url === '')
const deutsch = filmTitel(film({ sprache: 'de' }), HEUTE)
pruefe('Deutsches Original: belegt, Weg deutsch', deutsch.originalDeutsch === true && deutsch.streams[0]!.dub === true && synchroBelegt(deutsch))
pruefe('Fremde Originalsprache ohne Beleg: nicht belegt', !synchroBelegt(t))
const platz = filmTitel(film({ start: '2027-01-01', anbieterDe: [] }), HEUTE)
pruefe('Platzhalter 01.01.: kein Datum, angekündigt', platz.jpStart === undefined && platz.jpStatus === 'NOT_YET_RELEASED')
pruefe('Seitentitel nennt den Film', seitenTitel('Der Testfilm', t, false).includes('Animationsfilm und wo er läuft'))

console.log('Ton und Wege:')
const roh = { a: film({ jw: [{ anbieter: 'Netflix', art: 'FLATRATE', de: true }, { anbieter: 'JPC', art: 'BUY', de: true }] }) }
const leer = animeFilmIndex([], {})
const gebaut = baueFilmTitel(roh, leer, [], HEUTE).titel[0]!
pruefe('„laut JustWatch“ ohne Disc-Händler', JSON.stringify(gebaut.dubHinweis?.anbieter) === '["Netflix"]')
const nein = baueFilmTitel(roh, leer, [{ anilistId: filmKennung(900001), platform: 'netflix', dub: false, checkedAt: HEUTE }], HEUTE).titel[0]!
pruefe('Ein Handbeleg „nicht deutsch“ nimmt den Hinweis weg', nein.dubHinweis === undefined)
/* N205: Die Liste im Panel nennt je Anbieter die Angebotsarten; nur Angebote mit deutscher Tonspur zählen. */
const angebote = (anbieter: string, art: string, de = true) => ({ anbieter, art, ...(de ? { de: true as const } : {}) })
const kauf = { a: film({ jw: [angebote('Apple TV Store', 'RENT'), angebote('Apple TV Store', 'BUY'), angebote('Amazon Video', 'BUY'), angebote('Amazon Video', 'RENT', false), angebote('Netflix', 'FLATRATE'), angebote('Netflix Standard with Ads', 'ADS'), angebote('ZDF Live', 'FAST')] }) }
const hinweis = baueFilmTitel(kauf, leer, [], HEUTE).titel[0]!.dubHinweis!
pruefe('Angebotsarten je Anbieter, nur mit deutscher Tonspur', JSON.stringify(Object.fromEntries(hinweis.anbieter.map((a, i) => [a, hinweis.arten![i]]))) === JSON.stringify({ 'Apple TV Store': 'kl', 'Amazon Video': 'k', Netflix: 'af', 'ZDF Live': 'f' }))

console.log('Kinotermin:')
pruefe('Platzhalter wird kein Termin', kinostartVon(film({ kinoDe: ['2027-01-01', '2027-12-31'] })) === undefined)
pruefe('Vor dem Stichtag kein Termin', kinostartVon(film({ kinoDe: ['2026-12-24'] })) === undefined)
const kino = filmKinoReleases([film({ kinoDe: ['2027-03-04'] })])[0]!
pruefe('Kinostart mit Quelle, Synchro offen', kino.platform === 'kino' && kino.sprache === 'offen' && kino.sources?.[0] === 'https://www.themoviedb.org/movie/900001' && kino.year === 2027)
pruefe('Deutsches Original: Termin ohne „offen“', filmKinoReleases([film({ sprache: 'de', kinoDe: ['2027-03-04'] })])[0]!.sprache === undefined)

console.log('Teilen-Seite:')
const seiten = [filmTitel(film(), HEUTE), filmTitel(film({ sprache: 'de' }), HEUTE), filmTitel(film({ id: filmKennung(7), tmdbId: 7 }), HEUTE)]
vergibSeiten(seiten, new Set([filmKennung(7)]))
pruefe('Seite nur mit belegter Fassung oder Kinotermin', seiten[0]!.slug === '' && seiten[1]!.slug !== '' && seiten[2]!.slug === 'der-testfilm-100000007')

console.log('Meldung:')
const meldung = { articleTitle: '»Der Testfilm«', articleUrl: 'https://example.org/a', publishedAt: '2026-12-20', dates: [{ iso: '2026-12-24', context: '' }], platforms: ['rtlplus'] } as unknown as Vorschlag
const alt = filmTitel(film({ jahr: 1982 }), HEUTE)
const termine = releasesAus([meldung], [], [], HEUTE, [], [], [alt])
pruefe('Ein alter Film wird über den genauen Namen gefunden', termine[0]?.titleId === alt.id)
const ohneTermin = (titelDe: string[]): boolean => releasesAus([meldung], [], [], HEUTE, [], [], titelDe.map((titleDe, i) => ({ ...alt, id: alt.id - i, titleDe, titleEn: undefined }))).length === 0
pruefe('Nur ein Namensanfang trifft keinen alten Film', ohneTermin(['Der Testfilm und die Fortsetzung']))
pruefe('Zwei gleichnamige alte Filme: kein Termin', ohneTermin(['Der Testfilm', 'Der Testfilm']))

console.log('Datei fehlt im Bau:')
pruefe('nur eine bekannte Datei, ohne Tabelle jede', imBau('a.json', { 'a.json': '1' }) && !imBau('b.json', { 'a.json': '1' }) && imBau('b.json', {}))
/* Ein Bau ohne Filmdatei: Die Tabelle steht, bevor data.ts sie liest. */
Object.assign(globalThis, { __DATEI_KENNUNGEN__: { 'cartoons.json': '1' } })
const abrufe: string[] = []
globalThis.fetch = (async (adresse: string) => {
  abrufe.push(String(adresse))
  return new Response('[]')
}) as typeof fetch
const { loadCartoons } = await import('../web/src/lib/data.ts')
await loadCartoons({ titleById: new Map() } as unknown as Parameters<typeof loadCartoons>[0])
pruefe('ohne Filmdatei im Bau kein Abruf danach', abrufe.length === 1 && abrufe[0]!.includes('cartoons.json'))

console.log('Kopf des Panels:')
const { KopfText } = await import('../web/src/components/detail/kopf-text.tsx')
const kopfZeile = (titleDe: string, titleEn: string): string =>
  renderToStaticMarkup(createElement(KopfText, { title: { id: 1, titleDe, titleEn, streams: [] } as unknown as Title, name: titleDe, unter: '', fsk: undefined, meta: '30.06.2027', unterzeileKommt: false }))
pruefe('ohne weitere Schreibweise endet die Zeile ohne Trennpunkt', !kopfZeile('Shrek 5', 'Shrek 5').includes('30.06.2027 ·'))
pruefe('mit weiterer Schreibweise trennt der Punkt', kopfZeile('Der Name', 'Another Name').includes('30.06.2027 · '))

console.log('Kern ohne Cover:')
const ohnePlakat = filmeOhnePlakat({ a: { id: -100000001 }, b: { id: -100000002, cover: '/x.jpg' } })
pruefe('nur ein Film ohne Plakat bei TMDB ist kein Fehler', kernOhneCover([{ id: -100000001 }, { id: -100000002 }], ohnePlakat).join() === '-100000002')

if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
