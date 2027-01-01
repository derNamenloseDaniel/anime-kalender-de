/**
 * Westliche Animationsfilme: Kennungsbereich, Umformung der TMDB-Antwort, Aufnahme-Regel, Zwilling, JustWatch-Zuordnung.
 * Eingaben sind erfunden, kein Bestand, kein echtes Datum. Der Bestandsteil steht in `check-animationsfilm-bestand.ts`.
 */
import { isDeepStrictEqual } from 'node:util'
import { eintragAus, faelligeFilme, mitAngeboten, uebernimm, type FilmRoh } from './lib/animationsfilm-roh.ts'
import { deutschLautJustwatch, hinweisDeutsch, verworfenWeil } from './lib/animationsfilm.ts'
import { animeFilmIndex, istAnimeZwilling } from './lib/animationsfilm-zwilling.ts'
import { angeboteVon, holeFilmkatalog, jeTmdbKennung } from './lib/jw-filmkatalog.ts'
import { filmKennung, istFilmKennung } from '../shared/film-kennung.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

function gleich(name: string, ist: unknown, soll: unknown): void {
  pruefe(name, isDeepStrictEqual(ist, soll))
  if (!isDeepStrictEqual(ist, soll)) console.error(`    ist ${JSON.stringify(ist)}\n    soll ${JSON.stringify(soll)}`)
}

console.log('Kennungen:')
pruefe('Film 862 und Serie 862 tragen verschiedene Kennungen', filmKennung(862) === -100000862 && filmKennung(862) !== -862)
pruefe('Film-Kennung ist als solche erkennbar', istFilmKennung(-100000862))
pruefe('Serien-, Anime- und aniSearch-Kennungen sind keine Film-Kennungen', [-862, -399999, -100000000, 862, 10_000_862].every((id) => !istFilmKennung(id)))

console.log('TMDB-Antwort:')
const termin = (type: number, tag: string) => ({ type, release_date: `${tag}T00:00:00Z` })
const land = (iso_3166_1: string, ...release_dates: ReturnType<typeof termin>[]) => ({ iso_3166_1, release_dates })
const dienst = (provider_name: string) => [{ provider_name }]
const antwort = {
  id: 900001,
  title: 'Deutscher Name',
  original_title: 'Original',
  original_language: 'en',
  release_date: '2027-03-01',
  runtime: 90,
  genres: [{ id: 16, name: 'Animation' }],
  release_dates: {
    results: [
      land('DE', termin(3, '2027-03-04'), termin(2, '2027-02-01'), termin(1, '2027-01-01')),
      land('US', termin(3, '2027-03-01')),
    ],
  },
  'watch/providers': {
    results: {
      DE: {
        flatrate: dienst('Netflix'),
        rent: dienst('Apple TV'),
      },
      US: { flatrate: dienst('Max') },
    },
  },
}
const eintrag = eintragAus(antwort, '2026-12-25')!
pruefe('Kennung liegt im Filmbereich', eintrag.id === -100900001)
pruefe('Deutscher Kinostart nur aus Region DE, Typ 3', JSON.stringify(eintrag.kinoDe) === '["2027-03-04"]')
pruefe('Anbieter nur aus Region DE, auch Leihe', JSON.stringify(eintrag.anbieterDe) === '["Netflix","Apple TV"]')
const mitSteuerzeichen = eintragAus({ ...antwort, title: 'Ein\u0007Titel', overview: 'Erster Satz.\n\u009bZweiter\tSatz. \u0085' }, '2026-12-25')!
pruefe('Steuerzeichen fallen aus Titel und Handlung, Umbruch und Tab bleiben', mitSteuerzeichen.titleDe === 'Ein Titel' && mitSteuerzeichen.beschreibungDe === 'Erster Satz.\n Zweiter\tSatz.')
pruefe('Ohne Genre Animation kein Eintrag', eintragAus({ ...antwort, genres: [{ id: 35, name: 'Komödie' }] }, '2026-12-25') === null)
const japanisch = eintragAus({ ...antwort, original_language: 'ja' }, '2026-12-25')!
pruefe('Japanisches Original bleibt ein Stummel ohne Anbieter', japanisch.anbieterDe.length === 0 && japanisch.sprache === 'ja' && japanisch.kinoDe === undefined)

const voll = {
  ...antwort,
  poster_path: '/ersatz.jpg',
  backdrop_path: '/ersatz-breit.jpg',
  images: { posters: [{ file_path: '/plakat.jpg', iso_639_1: 'de', vote_average: 5 }], backdrops: [{ file_path: '/breit.jpg', iso_639_1: null, vote_average: 5 }] },
  overview: 'Eine Handlung.',
  production_countries: [{ iso_3166_1: 'FR' }, {}, { iso_3166_1: 'BE' }],
  production_companies: [{ name: 'Studio Eins' }, {}, { name: 'Studio Zwei' }],
  vote_average: 7.4,
  vote_count: 12,
  popularity: 3.14159,
  video: true,
  softcore: true,
  imdb_id: 'tt0900001',
  belongs_to_collection: { id: 77, name: 'Die Reihe', poster_path: '/weg.jpg' },
}
gleich('Alle Felder der Antwort landen am richtigen Platz', eintragAus(voll, '2026-12-25'), {
  id: -100900001,
  tmdbId: 900001,
  titleDe: 'Deutscher Name',
  titleOrig: 'Original',
  sprache: 'en',
  jahr: 2027,
  start: '2027-03-01',
  laufzeit: 90,
  cover: '/plakat.jpg',
  banner: '/breit.jpg',
  kinoDe: ['2027-03-04'],
  beschreibungDe: 'Eine Handlung.',
  studios: ['Studio Eins', 'Studio Zwei'],
  bewertung: 7.4,
  stimmen: 12,
  beliebtheit: 3.1,
  video: true,
  erwachsene: true,
  imdb: 'tt0900001',
  reihe: { id: 77, name: 'Die Reihe' },
  geholtAm: '2026-12-25',
  genres: ['Animation'],
  anbieterDe: ['Netflix', 'Apple TV'],
  land: ['FR', 'BE'],
})
const ohneBilder = eintragAus({ ...voll, images: undefined }, '2026-12-25')
gleich('Ohne Bilderliste gelten Plakat und Banner der Antwort', [ohneBilder?.cover, ohneBilder?.banner], ['/ersatz.jpg', '/ersatz-breit.jpg'])
gleich('Eine karge Antwort hinterlässt keine leeren Felder', eintragAus({ id: 900002, genres: [{ id: 16, name: 'Animation' }], release_date: '', overview: '', imdb_id: '', runtime: 0, vote_average: 0, vote_count: 0, popularity: 0 }, '2026-12-25'), {
  id: -100900002,
  tmdbId: 900002,
  titleOrig: '#900002',
  geholtAm: '2026-12-25',
  genres: ['Animation'],
  anbieterDe: [],
  land: [],
})
pruefe('Gleicher deutscher und Originaltitel: kein deutscher Titel', eintragAus({ ...antwort, title: 'Original' }, '2026-12-25')?.titleDe === undefined)
pruefe('Fehlt der Originaltitel, gilt der deutsche Name', eintragAus({ ...antwort, original_title: undefined }, '2026-12-25')?.titleOrig === 'Deutscher Name')
pruefe('Kennzeichen „adult“ allein genügt', eintragAus({ ...antwort, adult: true }, '2026-12-25')?.erwachsene === true)
gleich('Ohne Kennzeichen weder Video noch Erwachsenenfilm', [eintrag.video, eintrag.erwachsene], [undefined, undefined])
gleich('Stummel eines japanischen Originals', japanisch, { id: -100900001, tmdbId: 900001, titleOrig: 'Original', sprache: 'ja', genres: [], anbieterDe: [], land: [], geholtAm: '2026-12-25' })

console.log('Übernahme:')
const lager: Record<string, FilmRoh> = {}
pruefe('Ohne Auskunft bleibt der Bestand unberührt', uebernimm(lager, 900001, undefined, '2026-12-25') === 'ohne-auskunft' && Object.keys(lager).length === 0)
pruefe('Ein neuer Film zählt als neu', uebernimm(lager, 900001, antwort, '2026-12-25') === 'neu' && lager['-100900001']?.laufzeit === 90)
uebernimm(lager, 900009, { ...antwort, id: 900009, genres: [] }, '2026-12-25')
pruefe('Kein Animationsfilm hinterlässt einen Stummel, sonst gälte er täglich als neu', lager['-100900009']?.keineAnimation === true && faelligeFilme([900009], lager, '2026-12-25').length === 0)
pruefe('404 ohne Vorgänger hinterlässt einen toten Stummel', uebernimm(lager, 900010, null, '2026-12-25') === 'neu' && lager['-100900010']?.tmdbTot === '2026-12-25')
gleich('Der tote Stummel ist vollständig', lager['-100900010'], { id: -100900010, tmdbId: 900010, titleOrig: '#900010', genres: [], anbieterDe: [], land: [], geholtAm: '2026-12-25', tmdbTot: '2026-12-25' })
gleich('Der Stummel ohne Genre Animation ist vollständig', lager['-100900009'], { id: -100900009, tmdbId: 900009, titleOrig: '#900009', genres: [], anbieterDe: [], land: [], geholtAm: '2026-12-25', keineAnimation: true })
lager['-100900001']!.jw = [{ anbieter: 'WOW', art: 'FLATRATE' }]
pruefe('Ein Neuabruf behält die JustWatch-Angebote', uebernimm(lager, 900001, antwort, '2027-01-20') === 'bekannt' && lager['-100900001']?.jw?.length === 1)
pruefe('Ein Neuabruf rückt den Abruftag vor', lager['-100900001']?.geholtAm === '2027-01-20')
uebernimm(lager, 900001, null, '2027-02-01')
pruefe('404 auf Bekanntes markiert, behält aber den Namen', lager['-100900001']?.tmdbTot === '2027-02-01' && lager['-100900001']?.titleOrig === 'Original')
uebernimm(lager, 900001, null, '2027-03-01')
gleich('Zweites 404: der erste Tag bleibt, der Abruf rückt vor', [lager['-100900001']?.tmdbTot, lager['-100900001']?.geholtAm], ['2027-02-01', '2027-03-01'])

console.log('Aufnahme:')
const film = (o: Partial<FilmRoh>): FilmRoh => ({ id: -100900000, tmdbId: 900000, titleOrig: 'Erfunden', sprache: 'en', jahr: 2010, start: '2010-05-01', laufzeit: 90, genres: [], anbieterDe: ['Netflix'], studios: ['Studio'], land: [], geholtAm: '2026-12-25', ...o })
const ohne = animeFilmIndex([], {})
const urteil = (o: Partial<FilmRoh>) => verworfenWeil(film(o), ohne, '2026-12-25')
pruefe('Film mit Anbieter: aufgenommen', urteil({}) === undefined)
pruefe('39 Minuten und 99 Stimmen: kurz', urteil({ laufzeit: 39, stimmen: 99 }) === 'kurz')
pruefe('39 Minuten und 100 Stimmen: aufgenommen', urteil({ laufzeit: 39, stimmen: 100 }) === undefined)
pruefe('40 Minuten ohne Stimmen: aufgenommen', urteil({ laufzeit: 40 }) === undefined)
pruefe('Kurzes TMDB-„Video“ bleibt auch mit vielen Stimmen draußen', urteil({ laufzeit: 27, stimmen: 397, video: true }) === 'kurz')
pruefe('Langes TMDB-„Video“ (Direktveröffentlichung): aufgenommen', urteil({ laufzeit: 70, video: true }) === undefined)
pruefe('Erwachsenenfilm: draußen', urteil({ erwachsene: true }) === 'erwachsene')
pruefe('Tote Kennung: draußen', urteil({ tmdbTot: '2026-12-01' }) === 'tot')
pruefe('Bei TMDB kein Animationsfilm: draußen', urteil({ keineAnimation: true }) === 'keine-animation')
pruefe('Japanisches Original: draußen', urteil({ sprache: 'ja' }) === 'japanisch')
const nackt = { anbieterDe: [], studios: [], stimmen: 4 }
pruefe('Ohne Anbieter, Studio, Kino und mit 4 Stimmen: kein Beleg', urteil({ ...nackt, start: '2027-01-01' }) === 'ohne-beleg')
pruefe('Dasselbe mit 5 Stimmen und angekündigt: aufgenommen', urteil({ ...nackt, stimmen: 5, start: '2027-01-01' }) === undefined)
pruefe('Erschienen ohne Anbieter und Kino: ohne deutschen Bezug', urteil({ anbieterDe: [], stimmen: 99 }) === 'ohne-deutschen-bezug')
pruefe('Gestern erschienen zählt als erschienen, heute als angekündigt', urteil({ anbieterDe: [], start: '2026-12-24' }) === 'ohne-deutschen-bezug' && urteil({ anbieterDe: [], start: '2026-12-25' }) === undefined)
pruefe('Bekannter Klassiker ohne Anbieter (100 Stimmen): aufgenommen', urteil({ anbieterDe: [], stimmen: 100 }) === undefined)
pruefe('Deutsches Original ohne Anbieter: aufgenommen', urteil({ anbieterDe: [], sprache: 'de' }) === undefined)
pruefe('Deutscher Kinostart allein genügt', urteil({ anbieterDe: [], studios: [], kinoDe: ['2010-06-01'] }) === undefined)
pruefe('Angebot nur bei JustWatch genügt', urteil({ anbieterDe: [], studios: [], jw: [{ anbieter: 'MagentaTV', art: 'RENT' }] }) === undefined)

console.log('Tonbeleg:')
pruefe('Anbieter allein belegt keinen deutschen Ton', !hinweisDeutsch(film({ anbieterDe: ['Netflix'], jw: [{ anbieter: 'Netflix', art: 'FLATRATE' }] })))
pruefe('JustWatch-Tonspur de belegt', hinweisDeutsch(film({ jw: [{ anbieter: 'Netflix', art: 'FLATRATE', de: true }] })))
pruefe('Originalsprache Deutsch belegt', hinweisDeutsch(film({ sprache: 'de' })))
const spuren = film({
  jw: [
    { anbieter: 'Netflix', art: 'FLATRATE', de: true },
    { anbieter: 'Netflix', art: 'BUY', de: true },
    { anbieter: 'MagentaTV', art: 'RENT' },
    { anbieter: 'Joyn', art: 'FREE', de: true },
  ],
})
pruefe('JustWatch: nur Anbieter mit Tonspur de, jeder einmal', JSON.stringify(deutschLautJustwatch(spuren)) === '["Netflix","Joyn"]')
pruefe('JustWatch: nur andere Sprachen ergibt nichts', deutschLautJustwatch(film({ jw: [{ anbieter: 'MagentaTV', art: 'RENT' }] })).length === 0)
pruefe('JustWatch: ohne Angabe ergibt nichts', deutschLautJustwatch(film({ jw: undefined })).length === 0)

console.log('Zwilling:')
const anime = [{ id: 1, format: 'MOVIE', titleRomaji: 'Robin Hood', jpYear: 1990, runtimeMin: 52 }, { id: 2, format: 'TV', titleEn: 'Serienname', jpYear: 2010 }] as Title[]
const index = animeFilmIndex(anime, { '7': { tmdbId: 900005, kind: 'movie' }, '8': { tmdbId: 900006, kind: 'tv' } })
const zwilling = (o: Partial<FilmRoh>) => istAnimeZwilling(film(o), index)
pruefe('Gleiche TMDB-Filmkennung: Anime', zwilling({ tmdbId: 900005 }))
pruefe('Die Aufnahme-Regel verwirft den Zwilling als Anime', verworfenWeil(film({ tmdbId: 900005 }), index, '2026-12-25') === 'anime')
pruefe('Serienkennung zählt nicht als Filmkennung', !zwilling({ tmdbId: 900006 }))
pruefe('Gleicher Name, anderes Jahr (Robin Hood 1973): kein Zwilling', !zwilling({ titleOrig: 'Robin Hood', jahr: 1973, laufzeit: 83 }))
pruefe('Gleicher Name und Jahr, andere Laufzeit: kein Zwilling', !zwilling({ titleOrig: 'Robin Hood', jahr: 1990, laufzeit: 83 }))
pruefe('Name, Jahr ±1 und Laufzeit passen: Zwilling', zwilling({ titleOrig: 'Robin Hood', jahr: 1991, laufzeit: 55 }))
pruefe('Ohne Laufzeit entscheidet das Format: eine Serie ist kein Zwilling', !zwilling({ titleOrig: 'Serienname', jahr: 2010, laufzeit: undefined }))

console.log('Zwilling an den Grenzen:')
const grenzfaelle = [
  { id: 3, format: 'MOVIE', titleRomaji: 'Up', jpYear: 2000, runtimeMin: 90 },
  { id: 4, format: 'MOVIE', titleRomaji: 'X', jpYear: 2000, runtimeMin: 90 },
  { id: 5, format: 'MOVIE', titleRomaji: 'Doppelname', jpYear: 1990, runtimeMin: 90 },
  { id: 6, format: 'MOVIE', titleRomaji: 'Doppelname', jpYear: 2005, runtimeMin: 90 },
  { id: 7, format: 'MOVIE', titleRomaji: 'Ohne Dauer', jpYear: 2000 },
  { id: 8, format: 'MOVIE', titleRomaji: 'Ohne Jahr', runtimeMin: 90 },
  { id: 9, format: 'OVA', titleRomaji: 'Episodenfilm', jpYear: 2000, runtimeMin: 11, episodes: 9 },
] as Title[]
const enge = animeFilmIndex(grenzfaelle, {})
const paar = (titleOrig: string, o: Partial<FilmRoh> = {}) => istAnimeZwilling(film({ titleOrig, jahr: 2000, laufzeit: 90, ...o }), enge)
pruefe('Ein Name aus zwei Zeichen zählt', paar('Up'))
pruefe('Ein Name aus einem Zeichen zählt nicht', !paar('X'))
pruefe('Zwei Anime gleichen Namens: auch der ältere wird gefunden', paar('Doppelname', { jahr: 1990 }) && paar('Doppelname', { jahr: 2005 }))
pruefe('Jahr genau ±1: Zwilling', paar('Up', { jahr: 1999 }) && paar('Up', { jahr: 2001 }))
pruefe('Jahr ±2: kein Zwilling', !paar('Up', { jahr: 1998 }) && !paar('Up', { jahr: 2002 }))
pruefe('Film ohne Jahr: kein Zwilling', !paar('Up', { jahr: undefined }))
pruefe('Anime ohne Jahr: kein Zwilling', !paar('Ohne Jahr'))
pruefe('Laufzeit genau 10 Minuten daneben: Zwilling', paar('Up', { laufzeit: 100 }) && paar('Up', { laufzeit: 80 }))
pruefe('Laufzeit 11 Minuten daneben: kein Zwilling', !paar('Up', { laufzeit: 101 }) && !paar('Up', { laufzeit: 79 }))
pruefe('Episodenfilm (Animatrix: 9 × 11 Minuten): die Summe der Folgen zählt, auf 10 Minuten genau', paar('Episodenfilm', { laufzeit: 102 }) && paar('Episodenfilm', { laufzeit: 109 }) && !paar('Episodenfilm', { laufzeit: 110 }))
pruefe('… eine einzelne Folge daraus bleibt ein Zwilling, etwas dazwischen nicht', paar('Episodenfilm', { laufzeit: 12 }) && !paar('Episodenfilm', { laufzeit: 50 }))
pruefe('Anime-Film ohne Laufzeit: das Format genügt', paar('Ohne Dauer'))
pruefe('Film ohne Laufzeit, Anime ist ein Film: Zwilling', paar('Up', { laufzeit: undefined }))

console.log('JustWatch:')
const offers = [
  { monetizationType: 'FLATRATE', audioLanguages: ['en'], standardWebURL: 'https://beleg.invalid/a', package: { clearName: 'Netflix' } },
  { monetizationType: 'FLATRATE', audioLanguages: ['de'], standardWebURL: 'https://beleg.invalid/b', package: { clearName: 'Netflix' } },
  { monetizationType: 'RENT', audioLanguages: null, standardWebURL: 'https://beleg.invalid/c', package: { clearName: 'Kleinstladen' } },
]
const angebote = angeboteVon(offers)
pruefe('Je Anbieter und Art eine Zeile, deutsch wenn eine Auflösung es meldet', angebote.length === 2 && angebote.find((a) => a.anbieter === 'Netflix')?.de === true)
pruefe('Beide Anbieter tragen ihre Adresse, die erste je Zeile (Auswahl: `check-film-wege.ts`)', angebote.find((a) => a.anbieter === 'Kleinstladen')?.url === 'https://beleg.invalid/c' && angebote.find((a) => a.anbieter === 'Netflix')?.url === 'https://beleg.invalid/a')
const karte = jeTmdbKennung([
  { objectType: 'SHOW', content: { externalIds: { tmdbId: '900007' } }, offers },
  { objectType: 'MOVIE', content: { externalIds: { tmdbId: '900008' } }, offers },
])
pruefe('Eine Serie mit gleicher Kennung wird dem Film nicht zugeordnet', !karte.has(900007) && karte.has(900008))

const seiten = (liefert: number, soll: number, weitere = false) => {
  let n = 0
  return {
    abruf: (async () => {
      n++
      const edges = Array.from({ length: liefert }, (_, i) => ({ node: { objectType: 'MOVIE', content: { externalIds: { tmdbId: n * 1000 + i } }, offers: [] } }))
      return { data: { popularTitles: { totalCount: soll, pageInfo: { endCursor: 'x', hasNextPage: weitere && n === 1 }, edges } } }
    }) as never,
    pause: async () => {},
  }
}
const scheitert = async (w: ReturnType<typeof seiten>) => holeFilmkatalog(w).then(() => false, () => true)
pruefe('Der Katalog blättert über alle Seiten und Zeiträume', (await holeFilmkatalog(seiten(2, 2, true))).size === 32)
pruefe('Ein abgeschnittener Zeitraum lässt den Lauf scheitern', await scheitert(seiten(2, 9)))
pruefe('Eine Fehlerantwort lässt den Lauf scheitern', await scheitert({ abruf: (async () => ({ errors: [{ message: 'nein' }] })) as never, pause: async () => {} }))

const anfragen: { url: string; opt: { method?: string; headers?: Record<string, string>; body?: string } }[] = []
const leereSeite = { data: { popularTitles: { totalCount: 0, pageInfo: { endCursor: 'weiter', hasNextPage: true }, edges: [] } } }
let pausen = 0
await holeFilmkatalog({
  abruf: (async (url: string, opt: (typeof anfragen)[number]['opt']) => {
    anfragen.push({ url, opt })
    return { data: { popularTitles: { ...leereSeite.data.popularTitles, pageInfo: { endCursor: 'weiter', hasNextPage: anfragen.length === 1 } } } }
  }) as never,
  pause: async () => { pausen++ },
})
const koerper = anfragen.map((a) => JSON.parse(a.opt.body ?? '{}') as { query: string; variables: { after?: string; filter: { releaseYear: { min: number; max: number } } } })
gleich('Der Abruf geht als JSON an JustWatch', [anfragen[0]?.url, anfragen[0]?.opt.method, anfragen[0]?.opt.headers?.['content-type'], /anime-kalender\.de/.test(anfragen[0]?.opt.headers?.['user-agent'] ?? '')], ['https://apis.justwatch.com/graphql', 'POST', 'application/json', true])
gleich('Gefragt wird nach Animationsfilmen in Deutschland', { ...koerper[0]?.variables, frage: koerper[0]?.query.includes('popularTitles') }, { country: 'DE', language: 'de', filter: { objectTypes: ['MOVIE'], genres: ['ani'], releaseYear: { min: 1890, max: 1969 } }, frage: true })
gleich('Die zweite Seite fragt mit dem Zeiger der ersten, der nächste Zeitraum beginnt vorn', koerper.slice(0, 3).map((k) => k.variables.after ?? null), [null, 'weiter', null])
const jahre = koerper.slice(1).map((k) => k.variables.filter.releaseYear)
pruefe('Die Zeiträume schließen lückenlos an, von 1890 bis 2040', jahre[0]?.min === 1890 && jahre.at(-1)?.max === 2040 && jahre.every((j, i) => j.max >= j.min && (i === 0 || j.min === jahre[i - 1]!.max + 1)))
pruefe('Nach jedem Abruf eine Pause', pausen === anfragen.length)
const meldung = async (antwortJw: unknown): Promise<string> => holeFilmkatalog({ abruf: (async () => antwortJw) as never, pause: async () => {} }).then(() => 'kein Fehler', (e: Error) => e.message)
gleich('Der Fehler nennt die Ursache von JustWatch', await meldung({ ...leereSeite, errors: [{ message: 'nein' }] }), 'JustWatch-Filmkatalog: nein')
gleich('Eine Antwort ohne Titel ist ein Fehler', await meldung({ data: {} }), 'JustWatch-Filmkatalog: Antwort ohne Titel')
gleich('Ohne Gesamtzahl gibt es keine Vollständigkeitsprüfung', await meldung({ data: { popularTitles: { pageInfo: { endCursor: '', hasNextPage: false }, edges: [] } } }), 'kein Fehler')
gleich('Der Fehler nennt den abgeschnittenen Zeitraum', await meldung({ data: { popularTitles: { totalCount: 5, pageInfo: { endCursor: '', hasNextPage: false }, edges: [] } } }), 'JustWatch-Filmkatalog: 1890–1969 liefert 0 von 5')
const knoten = (tmdbId: number, objectType = 'MOVIE') => ({ objectType, content: { externalIds: { tmdbId } }, offers: [{ monetizationType: 'RENT', package: { clearName: 'WOW' } }, { monetizationType: 'FLATRATE', package: { clearName: 'WOW' } }] })
gleich('Kennung 1 zählt, 0 nicht; Angebote stehen sortiert daran', [...jeTmdbKennung([knoten(1), knoten(0), knoten(2, 'SHOW')])], [[1, [{ anbieter: 'WOW', art: 'FLATRATE' }, { anbieter: 'WOW', art: 'RENT' }]]])

console.log('Wiedervorlage:')
const bestand = { '-100000001': film({ tmdbId: 1, geholtAm: '2026-12-04' }), '-100000002': film({ tmdbId: 2, geholtAm: '2026-12-03' }) }
pruefe('Neue zuerst, dann älter als 21 Tage', JSON.stringify(faelligeFilme([1, 2, 3], bestand, '2026-12-25')) === '[3,2]')
const alte = { a: film({ tmdbId: 9, geholtAm: '2026-11-02' }), b: film({ tmdbId: 8, geholtAm: '2026-11-02' }), c: film({ tmdbId: 7, geholtAm: '2026-11-03' }), d: film({ tmdbId: 6, geholtAm: '2026-11-01' }) }
gleich('Älteste Stände zuerst, bei gleichem Tag nach Kennung', faelligeFilme([], alte, '2026-12-25'), [6, 8, 9, 7])
const kino = (tmdbId: number, tag: string, geholtAm: string) => film({ tmdbId, kinoDe: ['1970-01-01', tag], geholtAm })
const nahe = { '-100000001': kino(1, '2026-12-11', '2026-12-22'), '-100000002': kino(2, '2027-03-25', '2026-12-22'), '-100000003': kino(3, '2027-01-01', '2026-12-23') }
gleich('Nahe Kinostarts (14 Tage danach bis 90 davor) kommen jeden dritten Tag, vor den neuen', faelligeFilme([1, 2, 3, 4], nahe, '2026-12-25'), [1, 2, 4])
const ferne = { '-100000001': kino(1, '2026-12-10', '2026-12-04'), '-100000002': kino(2, '2027-03-26', '2026-12-22'), '-100000003': kino(3, '2027-03-26', '2026-12-03') }
gleich('Ferne Kinostarts behalten die 21 Tage', faelligeFilme([], ferne, '2026-12-25'), [3])
const jw = { a: film({ tmdbId: 5, jw: [{ anbieter: 'Netflix', art: 'FLATRATE' }] }), b: film({ tmdbId: 6 }) }
mitAngeboten(jw, new Map([[6, [{ anbieter: 'WOW', art: 'FLATRATE' }]]]))
pruefe('Der Katalog ersetzt die Angebote je Film, verschwundene fallen weg', jw.a.jw === undefined && jw.b.jw?.[0]?.anbieter === 'WOW')

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
