/**
 * Westliche Animationsfilme, Wert für Wert: Titel, Bezugswege, Kinotermin, Teilen-Seite, die geschriebenen Dateien und DD-62.
 * Läuft ganz in einer Wegwerf-Wurzel (`AK_ROOT`), Eingaben sind erfunden.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { FilmRoh } from './lib/animationsfilm-roh.ts'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'animationsfilm-ausgabe-'))
process.env.AK_ROOT = wurzel
const schreibeDatei = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const lies = <T>(name: string): T => JSON.parse(readFileSync(join(wurzel, name), 'utf8')) as T
for (const ordner of ['data/curated', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
// grundlagen.ts liest diese zwei Handdateien schon beim Import.
for (const name of ['data/kino-ankuendigungen.yaml', 'data/anisearch-ids-hand.yaml']) schreibeDatei(name, '[]')

const { baueFilmTitel, filmKinoReleases, filmTitel, mitGefuehrtemStart, schreibeAnimationsfilme, vergibSeiten } = await import('./bau/animationsfilme.ts')
const { setzeCartoonErstausgabe } = await import('./bau/cartoon-belege.ts')
const { lagereCartoonHandlungenAus } = await import('./bau/cartoon-handlungen.ts')
const { synopsenDatei } = await import('../shared/synopsis-gruppe.ts')
const { animeFilmIndex } = await import('./lib/animationsfilm-zwilling.ts')
const { beliebterFilmFehlt } = await import('../tools/daten-detektiv/regeln-filme.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const glatt = ist === undefined ? ist : (JSON.parse(JSON.stringify(ist)) as unknown)
  if (isDeepStrictEqual(glatt, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(glatt)}`)
}

const HEUTE = '2026-12-25'
const id = (tmdb: number): number => -(100_000_000 + tmdb)
const film = (o: Partial<FilmRoh> = {}): FilmRoh => ({
  id: id(o.tmdbId ?? 900001),
  tmdbId: 900001,
  titleOrig: 'The Test Film',
  titleDe: 'Der Testfilm',
  sprache: 'en',
  jahr: 2020,
  start: '2020-03-01',
  laufzeit: 90,
  genres: ['Animation'],
  anbieterDe: ['Netflix'],
  land: ['US', 'GB'],
  studios: ['Studio'],
  stimmen: 500,
  geholtAm: HEUTE,
  ...o,
})

function pruefeTitel(): void {
  console.log('Titel:')
  const jw = [
    { anbieter: 'Netflix', art: 'BUY', url: 'https://www.netflix.com/title/2' },
    { anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1' },
  ]
  const voll = filmTitel(film({ jw, cover: '/a.jpg', banner: '/b.jpg', bewertung: 7.04, stimmen: 10, anbieterDe: ['Netflix', 'Apple TV Store'] }), HEUTE)
  pruefe('alle Felder; das Abo-Angebot gibt die Adresse', voll, {
    id: -100900001,
    slug: '',
    titleDe: 'Der Testfilm',
    titleEn: 'The Test Film',
    format: 'MOVIE',
    jpYear: 2020,
    jpStart: '2020-03-01',
    runtimeMin: 90,
    genres: ['Animation'],
    coverImage: 'https://image.tmdb.org/t/p/w342/a.jpg',
    bannerImage: 'https://image.tmdb.org/t/p/w1280/b.jpg',
    keywords: ['Cartoon'],
    land: 'US',
    score: 70,
    scoreQuelle: 'tmdb',
    streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }],
    dubConfidence: 'low',
    westlich: true,
    tmdbId: 900001,
    studios: ['Studio'],
  })
  const karg = filmTitel(film({ bewertung: 7, stimmen: 9, studios: [] }), HEUTE)
  pruefe('neun Stimmen: keine Wertung; ohne Bild und Studio nichts davon', [karg.score, karg.coverImage, karg.bannerImage, karg.studios], [null, null, null, null])
  pruefe('das Abo-Angebot gewinnt auch, wenn es zuerst steht', filmTitel(film({ jw: [...jw].reverse() }), HEUTE).streams[0]!.url, 'https://www.netflix.com/title/1')
  pruefe('ohne Wertung keine Zahl', filmTitel(film({ stimmen: 50 }), HEUTE).score, undefined)
}

function pruefeDatum(): void {
  console.log('Datum und Status:')
  const lage = (o: Partial<FilmRoh>, heute = HEUTE): unknown[] => {
    const t = filmTitel(film(o), heute)
    return [t.jpStart ?? null, t.jpStatus ?? null]
  }
  pruefe('Platzhalter in der Zukunft: nur das Jahr', lage({ start: '2027-12-31', anbieterDe: [] }), [null, 'NOT_YET_RELEASED'])
  pruefe('Platzhalter von heute zählt', lage({ start: '2027-01-01' }, '2027-01-01'), [null, 'NOT_YET_RELEASED'])
  pruefe('Platzhalter in der Vergangenheit bleibt Datum', lage({ start: '2020-01-01' }), ['2020-01-01', null])
  pruefe('ohne Datum und ohne Anbieter: angekündigt', lage({ start: undefined, anbieterDe: [] }), [null, 'NOT_YET_RELEASED'])
  pruefe('ohne Datum, aber bei einem Anbieter: kein Status', lage({ start: undefined }), [null, null])
  pruefe('mit Datum, ohne Anbieter: kein Status', lage({ anbieterDe: [] }), ['2020-03-01', null])
}

const ANGEBOTE: FilmRoh['jw'] = [
  { anbieter: 'Apple TV', art: 'BUY', url: 'https://tv.apple.com/de/movie/x/umc.1', de: true },
  { anbieter: 'MagentaTV', art: 'RENT', url: 'https://web.magentatv.de/film/x' },
  { anbieter: 'YouTube', art: 'FREE', url: 'https://www.youtube.com/watch?v=abc', de: true },
]

function pruefeWege(): void {
  console.log('Wege, Ton, Handbelege:')
  const leer = animeFilmIndex([], {})
  const bau = (f: FilmRoh, belege: Parameters<typeof baueFilmTitel>[2] = [], heute = HEUTE) => baueFilmTitel({ a: f }, leer, belege, heute)
  const r = bau(film({ jw: ANGEBOTE }))
  pruefe('Bezugswege aus JustWatch: am Titel nur Dienste mit eigener Plattform, Kauf und Leihe lädt das Panel (`film-wege.ts`)', r.titel[0]!.watchLinks?.map((w) => `${w.name} ${w.zugang} ${w.url}`), ['YouTube kostenlos https://www.youtube.com/watch?v=abc'])
  const abo = (anbieter: string, art: string, n: string) => ({ anbieter, art, url: `https://www.netflix.com/title/${n}` })
  const jwDrei = [abo('Netflix', 'BUY', '1'), abo('Netflix', 'FLATRATE', '2'), abo('Netflix Standard with Ads', 'FLATRATE', '3')]
  pruefe('Abo vor Kauf, bei zwei Abo-Angeboten desselben Anbieters gilt das erste', filmTitel(film({ jw: jwDrei }), HEUTE).streams[0]!.url, 'https://www.netflix.com/title/2')
  pruefe('„laut JustWatch“: nur Angebote mit deutschem Ton', r.titel[0]!.dubHinweis, { quelle: 'justwatch', anbieter: ['Apple TV', 'YouTube'], arten: ['k', 'f'] })
  pruefe('Titel und Rohfilm bleiben gepaart', [r.filme.length, r.filme[0]!.tmdbId], [1, 900001])
  pruefe('deutsches Original: kein Hinweis neben dem Beleg', bau(film({ sprache: 'de', jw: ANGEBOTE })).titel[0]!.dubHinweis, undefined)
  const beleg = { anilistId: id(900001), platform: 'netflix' as const, checkedAt: HEUTE, url: 'https://www.netflix.com/title/9' }
  pruefe('ein Ja trägt Adresse und Ton nach', bau(film(), [{ ...beleg, dub: true }]).titel[0]!.streams, [{ platform: 'netflix', url: 'https://www.netflix.com/title/9', dub: true }])
  pruefe('ein Beleg für Anime (positive Kennung) bleibt draußen', bau(film(), [{ ...beleg, anilistId: 900001, dub: true }]).titel[0]!.streams, [{ platform: 'netflix', url: '' }])
  const jwNetflix: FilmRoh['jw'] = [{ anbieter: 'Netflix', art: 'FLATRATE', de: true }]
  pruefe('„nicht verfügbar“ nimmt auch den JustWatch-Hinweis', bau(film({ jw: jwNetflix }), [{ ...beleg, available: false }]).titel[0]!.dubHinweis, undefined)
  const bald = film({ anbieterDe: [], start: '2027-05-01', stimmen: 50 })
  pruefe('angekündigt zählt nur bis zum Start', [bau(bald).titel.length, bau(bald, [], '2027-05-02').titel.length], [1, 0])
  pruefe('der Bau rechnet den Platzhalter mit seinem Tag', bau(film({ anbieterDe: [], start: '2027-01-01', stimmen: 50 })).titel[0]!.jpStart, undefined)
}

function pruefeTerminUndSeite(): void {
  console.log('Kinotermin und Teilen-Seite:')
  pruefe('der Termin, Feld für Feld; der früheste gültige Tag', filmKinoReleases([film({ kinoDe: ['2028-05-05', '2027-03-04'] })]), [
    {
      slug: 'kino-film-900001',
      titleId: -100900001,
      name: 'Der Testfilm',
      platform: 'kino',
      releaseType: 'movie',
      schedule: { firstEpisodeDate: '2027-03-04' },
      year: 2027,
      sources: ['https://www.themoviedb.org/movie/900001'],
      sprache: 'offen',
    },
  ])
  const wieder = (belegt?: number[]) => filmKinoReleases([film({ kinoDe: ['2027-03-04'] })], belegt && new Set(belegt))[0]!.sprache ?? null
  pruefe('belegte deutsche Fassung: kein „Synchro offen“, nur an diesem Film', [wieder([id(900001)]), wieder([id(900002)]), wieder()], [null, 'offen', 'offen'])
  pruefe('ein Kinostart am Stichtag zählt', filmKinoReleases([film({ kinoDe: ['2026-12-25'] })]).length, 1)
  const imKino: FilmRoh['jw'] = [{ anbieter: 'Netflix', art: 'FLATRATE' }, { anbieter: 'Cinestar', art: 'CINEMA' }]
  const tag = (o: Partial<FilmRoh>): string | null => filmKinoReleases([film(o)])[0]?.schedule.firstEpisodeDate ?? null
  pruefe('Neujahr und Silvester zählen, wenn die Kinos den Film führen', [tag({ kinoDe: ['2027-01-01'], jw: imKino }), tag({ kinoDe: ['2027-12-31'], jw: imKino })], ['2027-01-01', '2027-12-31'])
  pruefe('ohne Kinoprogramm bleiben beide Platzhalter', [tag({ kinoDe: ['2027-01-01'], jw: imKino.slice(0, 1) }), tag({ kinoDe: ['2027-12-31'] })], [null, null])
  pruefe('im Kinoprogramm ist auch der Starttag echt', filmTitel(film({ start: '2027-01-01', jw: imKino }), HEUTE).jpStart, '2027-01-01')
  const termin = (bisher: string | undefined, tagNeu: string): string | null => {
    const vorher = bisher ? filmKinoReleases([film({ kinoDe: [bisher], jw: imKino })]) : []
    return filmKinoReleases(Object.values(mitGefuehrtemStart({ a: film({ kinoDe: [tagNeu] }) }, vorher)))[0]?.schedule.firstEpisodeDate ?? null
  }
  pruefe('Angebot weg, Tag bleibt', termin('2027-01-01', '2027-01-01'), '2027-01-01')
  pruefe('ein nie geführter oder anderer Stichtag bleibt Platzhalter', [termin(undefined, '2027-01-01'), termin('2027-01-01', '2027-12-31')], [null, null])
  pruefe('ohne deutschen Titel der Originaltitel', filmKinoReleases([film({ titleDe: undefined, kinoDe: ['2027-03-04'] })])[0]!.name, 'The Test Film')
  const slug = (o: Partial<Title>): string => {
    const t = { id: -100000007, slug: '', originalDeutsch: true, streams: [], ...o } as unknown as Title
    vergibSeiten([t], new Set())
    return t.slug
  }
  pruefe('Name gekürzt auf 60, kein Bindestrich am Ende', slug({ titleDe: `${'a'.repeat(59)} zusatz` }), `${'a'.repeat(59)}-100000007`)
  pruefe('ohne deutschen Titel der englische', slug({ titleEn: 'Name' }), 'name-100000007')
  pruefe('ohne brauchbaren Namen nur die Zahl', slug({}), '100000007')
  pruefe('der Tonhinweis allein gibt eine Seite', slug({ originalDeutsch: undefined, dubHinweis: { quelle: 'justwatch', anbieter: ['Netflix'] }, titleDe: 'Hinweis' }), 'hinweis-100000007')
  pruefe('ohne Beleg, Hinweis und Termin keine Seite', slug({ originalDeutsch: undefined, titleDe: 'Nichts' }), '')
}

async function mitAusgabe(fn: () => unknown): Promise<string> {
  const zeilen: string[] = []
  const { log, warn, error } = console
  console.log = console.warn = console.error = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    await fn()
  } finally {
    Object.assign(console, { log, warn, error })
  }
  return zeilen.join('\n')
}

const BELIEBT = film({ tmdbId: 900010, stimmen: 500, jw: ANGEBOTE, beschreibungDe: 'Zehn.' })

async function pruefeSchreiber(): Promise<void> {
  console.log('Schreiber:')
  let termine: unknown = null
  const stumm = await mitAusgabe(() => (termine = schreibeAnimationsfilme([])))
  pruefe('ohne Rohdatei: keine Termine, keine Datei', [termine, existsSync(join(wurzel, 'public/data/animationsfilme.json'))], [[], false])
  pruefe('ohne Rohdatei: eine Warnung', stumm.includes('animationsfilme.json bleibt auf dem letzten Stand'), true)
  const jahr = (tmdbId: number, j: number): FilmRoh => film({ tmdbId, jahr: j, titleDe: `Film ${tmdbId}`, titleOrig: `Film ${tmdbId}` })
  const roh = [BELIEBT, jahr(5, 2019), jahr(7, 2022), jahr(9, 2022), film({ tmdbId: 11, kinoDe: ['2099-03-04'], jahr: 2001, titleOrig: 'Kino', titleDe: 'Kino' }), jahr(13, 2015), jahr(15, 2016), jahr(17, 2003)]
  schreibeDatei('data/animationsfilme.json', Object.fromEntries(roh.map((f) => [f.tmdbId, f])))
  schreibeDatei('data/tmdb-titles.json', { '1': { tmdbId: 13, kind: 'movie' } })
  schreibeDatei('public/data/ohne-synchro.json', [{ id: 2, format: 'MOVIE', titleRomaji: 'Film 15', jpYear: 2016, runtimeMin: 90 }])
  schreibeDatei('data/dub-confirmed.yaml', '- anilistId: -100000005\n  platform: netflix\n  dub: true\n  url: https://www.netflix.com/title/5\n  checkedAt: 2026-12-25\n')
  // Animatrix (01.01.2027): AniList nennt eine andere Laufzeit je Folge; erst die aus aniSearch (9 × 10) passt zum Film mit 90 Minuten.
  schreibeDatei('data/anisearch.json', { '3': { info: { runtimeMinutes: 10 } } })
  const anime = [{ id: 1, format: 'MOVIE', titleRomaji: 'Film 9', jpYear: 2022, runtimeMin: 90 }, { id: 3, format: 'OVA', titleRomaji: 'Film 17', jpYear: 2003, episodes: 9, runtimeMin: 7 }] as Title[]
  const aus = await mitAusgabe(() => (termine = schreibeAnimationsfilme(anime)))
  const liste = lies<Title[]>('public/data/animationsfilme.json')
  pruefe('neueste zuerst; Anime-Zwillinge (Liste, ohne Synchro, TMDB-Kennung, Laufzeit laut aniSearch) fehlen', liste.map((t) => t.tmdbId), [7, 900010, 5, 11])
  pruefe('der Handbeleg erreicht den Titel und gibt ihm eine Seite', [liste[2]!.slug, liste[2]!.streams[0]!.dub], ['film-5-100000005', true])
  pruefe('Kinotermin zurück, der Film hat eine Seite', [(termine as { titleId: number }[]).map((r) => r.titleId), liste[3]!.slug], [[id(11)], 'kino-100000011'])
  await mitAusgabe(() => lagereCartoonHandlungenAus())
  const gruppe = lies<Record<string, unknown>>(`public/data/synopses/${synopsenDatei(id(900010))}.json`)
  pruefe('Beschreibung in der Synopsen-Gruppe, Quelle ist die Filmseite', gruppe[String(id(900010))], { de: 'Zehn.', deSource: { name: 'themoviedb.org', url: 'https://www.themoviedb.org/movie/900010' } })
  pruefe('die Filmdatei trägt keine Beschreibung, sonst ist sie gleich', lies<Title[]>('public/data/animationsfilme.json'), liste.map(({ synopsis: _text, ...rest }) => rest))
  pruefe('Ergebniszeile', aus.includes('4 westliche Animationsfilme geschrieben, 1 Kinotermine'), true)
  for (const name of ['data/tmdb-titles.json', 'public/data/ohne-synchro.json']) rmSync(join(wurzel, name))
  schreibeDatei('data/animationsfilme.json', { a: film({ tmdbId: 19, start: '2099-01-01', anbieterDe: [] }) })
  await mitAusgabe(() => schreibeAnimationsfilme([]))
  const [bald] = lies<Title[]>('public/data/animationsfilme.json')
  pruefe('ohne die Vergleichsdateien läuft er; der Tag von heute macht 01.01. zum Platzhalter', [bald!.tmdbId, bald!.jpStart ?? null], [19, null])
  schreibeDatei('data/animationsfilme.json', { a: film({ tmdbId: 21, kinoDe: ['2099-03-04'], titleOrig: 'Animal', titleDe: 'Animal' }), b: film({ tmdbId: 23, titleOrig: 'Anderer', titleDe: 'Anderer', jahr: 2001 }) })
  schreibeDatei('data/titel-de.yaml', JSON.stringify([{ id: id(21), titleDe: 'Aufstand', quellen: ['a', 'b'] }]))
  await mitAusgabe(() => (termine = schreibeAnimationsfilme([])))
  const nach = (n: number) => lies<Title[]>('public/data/animationsfilme.json').find((t) => t.tmdbId === n)
  pruefe('ein Name aus titel-de.yaml steht am Film, am Kinotermin und in der Adresse, der Originaltitel bleibt', [nach(21)?.titleDe, nach(21)?.titleEn, (termine as { name: string }[])[0]?.name, nach(21)?.slug], ['Aufstand', 'Animal', 'Aufstand', 'aufstand-100000021'])
  pruefe('… und nur an diesem Film', nach(23)?.titleDe, 'Anderer')
  schreibeDatei('data/animationsfilme.json', { a: film({ tmdbId: 25, kinoDe: ['2099-01-01'] }) })
  schreibeDatei('public/data/releases.json', [{ slug: 'kino-film-25', schedule: { firstEpisodeDate: '2099-01-01' } }])
  await mitAusgabe(() => (termine = schreibeAnimationsfilme([])))
  pruefe('der Bau liest den geführten Tag aus releases.json', (termine as { slug: string }[]).map((r) => r.slug), ['kino-film-25'])
  rmSync(join(wurzel, 'public/data/releases.json'))
}

/** Asterix, 14.01.2027: Der Handeintrag belegt die Fassung am Film, der Kinotermin sagt nicht mehr „Synchro offen“. */
async function pruefeWiederauffuehrung(): Promise<void> {
  console.log('Wiederaufführung:')
  let termine: unknown = null
  const kino = (tmdbId: number): FilmRoh => film({ tmdbId, jahr: 1967 + tmdbId, titleDe: `Klassiker ${tmdbId}`, titleOrig: `Classic ${tmdbId}`, kinoDe: ['2099-03-04'] })
  schreibeDatei('data/animationsfilme.json', { a: kino(31), b: kino(33), c: kino(35) })
  const quelle = '  sources:\n    - https://de.wikipedia.org/wiki/Erfunden\n'
  schreibeDatei('data/erstausgabe-von-hand.yaml', `- anilistId: ${id(33)}\n  zeitraum: '1970'\n${quelle}- anilistId: -44\n  von: '1990-01-01'\n${quelle}- anilistId: 45\n  von: '1990-01-01'\n${quelle}${[37, 39].map((n) => `- anilistId: ${id(n)}\n  zeitraum: '1970'\n${quelle}`).join('')}`)
  const aus = await mitAusgabe(() => (termine = schreibeAnimationsfilme([])))
  pruefe('nur der belegte Film verliert „offen“', (termine as { titleId: number; sprache?: string }[]).map((r) => [r.titleId, r.sprache ?? null]), [[id(31), 'offen'], [id(33), null], [id(35), 'offen']])
  pruefe('der Film trägt die Erstausgabe, die Nachbarn nicht', lies<Title[]>('public/data/animationsfilme.json').map((t) => [t.tmdbId, t.deErstausgabe ?? null]).sort((a, b) => Number(a[0]) - Number(b[0])), [
    [31, null],
    [33, { quelle: 'wikipedia', zeitraum: '1970', synchro: true, beleg: 'https://de.wikipedia.org/wiki/Erfunden' }],
    [35, null],
  ])
  pruefe('gewarnt wird nur für die fehlenden Filme, nicht für Serie und Anime', /2 Film-Erstausgaben nicht gesetzt.*: -100000037, -100000039$/m.test(aus), true)
  pruefe('die Serien sehen nur ihren Eintrag', setzeCartoonErstausgabe([]), { gesetzt: 0, uebersprungen: [-44] })
}

function pruefeRegel(): void {
  console.log('DD-62:')
  const bestand = { heute: HEUTE, titles: [], ohneSynchro: [] }
  for (const name of ['data/animationsfilme.json', 'public/data/animationsfilme.json']) rmSync(join(wurzel, name))
  pruefe('ohne Dateien: nichts geprüft, kein Absturz', [beliebterFilmFehlt(bestand).geprueft, beliebterFilmFehlt(bestand).treffer], [0, []])
  schreibeDatei('data/tmdb-titles.json', { '1': { tmdbId: 13, kind: 'movie' } })
  schreibeDatei('data/animationsfilme.json', { a: BELIEBT, b: film({ tmdbId: 13, stimmen: 900 }) })
  schreibeDatei('public/data/animationsfilme.json', [])
  pruefe('liest Rohbestand, Auslieferung und TMDB-Kennungen selbst', beliebterFilmFehlt(bestand), {
    id: 'DD-62',
    name: 'Beliebter Animationsfilm ohne Eintrag',
    folge: 'Besucher findet einen bekannten Film nicht',
    geprueft: 2,
    treffer: [{ schluessel: '900010', text: 'Der Testfilm (500 Stimmen) fehlt auf der Seite', ort: 'https://www.themoviedb.org/movie/900010' }],
  })
  schreibeDatei('public/data/animationsfilme.json', [{ id: id(900010) }])
  pruefe('ausgeliefert: kein Fund', beliebterFilmFehlt(bestand).treffer, [])
  const rand = { a: film({ tmdbId: 21, stimmen: 499 }), b: film({ tmdbId: 23, stimmen: 900, anbieterDe: [] }) }
  pruefe('beliebt ab 500 Stimmen und nur mit deutschem Anbieter', beliebterFilmFehlt(bestand, rand, [], {}).geprueft, 0)
}

try {
  pruefeTitel()
  pruefeDatum()
  pruefeWege()
  pruefeTerminUndSeite()
  await pruefeSchreiber()
  await pruefeWiederauffuehrung()
  pruefeRegel()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
