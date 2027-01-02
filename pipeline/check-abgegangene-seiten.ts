/**
 * Zusicherung: Nimmt der Bau eine ausgelieferte Titelseite weg, führt ihre Adresse weiter, ohne Eintrag von Hand (02.01.2027).
 * Die Fälle sind echt (Namen, Jahre, Studios und Kennungen aus TMDB, AniList und der Git-Historie von `public/data`): „Rubble & Crew“ doppelt,
 * „Digital Circus: Sideshow“ neu angelegt, „Me & Mickey“ und „Playdate with Winnie the Pooh“ umbenannt, „Animatrix“ und „Gotham Knight“ als Film
 * und Anime, „Fireheart“ ohne Seite. Nur „Rubble & Crew“ trägt Testkennungen: Das echte Paar steht auch in der Handliste. Echte Bauschritte in
 * einer Wegwerf-Wurzel (`AK_ROOT`); die Weiterleitung selbst prüft `check-seiten-umleitungen-lauf.ts`.
 * Aufruf: `npx tsx pipeline/check-abgegangene-seiten.ts`
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'abgegangene-seiten-'))
process.env.AK_ROOT = wurzel
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const lies = <T>(name: string, vorgabe: T): T => (existsSync(join(wurzel, name)) ? (JSON.parse(readFileSync(join(wurzel, name), 'utf8')) as T) : vorgabe)
for (const ordner of ['data/curated', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
// grundlagen.ts liest die ersten zwei Handdateien schon beim Import, 13-3-listen.ts die dritte.
for (const name of ['data/kino-ankuendigungen.yaml', 'data/anisearch-ids-hand.yaml', 'data/fanservice-urteil.yaml']) schreibe(name, '[]')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)}`)
}

const umzug = (): [number, number][] => lies('data/cartoon-umzug.json', [])
const alteSeiten = (): [number, string][] => lies('data/alte-seiten.json', [])
const serie = (tmdbId: number, titleEn: string, start: string, studio: string, o: object = {}) => ({
  id: -tmdbId,
  tmdbId,
  titleEn,
  jahr: Number(start.slice(0, 4)),
  start,
  genres: ['Animation'],
  anbieterDe: ['Netflix'],
  land: ['US'],
  studios: [studio],
  geholtAm: '2026-12-25',
  ...o,
})
const datei = (...liste: { id: number }[]) => Object.fromEntries(liste.map((e) => [String(e.id), e]))
const RUBBLE_WEG = serie(986277, 'Rubble & Crew', '2023-02-03', 'Spin Master', { episodes: 78 })
const RUBBLE = serie(914875, 'Rubble & Crew', '2023-02-03', 'Spin Master', { episodes: 176, stimmen: 31, anbieterDe: ['WOW'] })
const SIDESHOW = (tmdbId: number) => serie(tmdbId, 'The Amazing Digital Circus: Sideshow', '2026-12-11', 'Glitch Productions')
const MICKEY = serie(205118, 'Me & Mickey', '2022-06-27', 'Disney Television Animation')
const WINNIE = serie(228674, 'Playdate with Winnie the Pooh', '2023-08-18', 'OddBot')
const ABGEMELDET = serie(341401, 'Blue Beetle', '2026-05-01', 'DC')

async function pruefeSerien(): Promise<void> {
  console.log('Serien:')
  const { schreibeCartoons } = await import('./bau/nebendateien.ts')
  /* Ausgeliefert, wie es vor der Zusammenlegung stand: jede Serie mit eigener Seite, das Doppel schon dabei. */
  const { alsTitel } = await import('./lib/cartoons.ts')
  schreibe('public/data/cartoons.json', [RUBBLE_WEG, RUBBLE, SIDESHOW(345433), MICKEY, WINNIE, ABGEMELDET].map((e) => alsTitel(e as never)))
  schreibe('data/cartoons.json', datei(RUBBLE_WEG, RUBBLE, SIDESHOW(345849), { ...MICKEY, titleDe: 'Micky und Ich' } as never, { ...WINNIE, titleDe: 'Spielstunde mit Winnie Puuh' } as never, { ...ABGEMELDET, tmdbTot: '2026-11-12' } as never))
  schreibeCartoons()
  pruefe('doppelt und neu angelegt: die alte Kennung zieht auf die bleibende um', umzug(), [[-986277, -914875], [-345433, -345849]])
  pruefe('jede verlassene Adresse steht im Gedächtnis, auch die des gelöschten Eintrags', alteSeiten().map(([, a]) => a).sort(), [
    'blue-beetle-341401', 'me-mickey-205118', 'playdate-with-winnie-the-pooh-228674', 'rubble-crew-986277', 'the-amazing-digital-circus-sideshow-345433',
  ])
  const vorher = JSON.stringify([umzug(), alteSeiten()])
  schreibeCartoons()
  pruefe('zweiter Bau: nichts kommt dazu', JSON.stringify([umzug(), alteSeiten()]), vorher)

  /* TMDB dreht die Stimmen: ohne Gedächtnis wechselte der bleibende Eintrag und damit die Adresse. */
  schreibe('data/cartoons.json', datei({ ...RUBBLE_WEG, stimmen: 90 } as never, RUBBLE, SIDESHOW(345849), SIDESHOW(345900)))
  schreibeCartoons()
  const ids = () => lies<Title[]>('public/data/cartoons.json', []).map((t) => t.id).sort((a, b) => b - a)
  pruefe('einmal zusammengelegt bleibt zusammengelegt, auf demselben Eintrag', ids(), [-345849, -914875])
  pruefe('… mit den Anbietern beider', lies<Title[]>('public/data/cartoons.json', []).find((t) => t.id === -914875)?.streams.map((s) => s.platform), ['wow', 'netflix'])
  pruefe('ein Doppel, das nie ausgeliefert war, kommt nicht in den Umzug', umzug().length, 2)

  /* „Clash of Clans“ (Netflix), zweimal angekündigt: beide waren mit eigener Seite draußen. */
  const clash = (tmdbId: number) => ({ id: -tmdbId, tmdbId, titleEn: 'Clash of Clans', genres: ['Animation'], anbieterDe: [], land: ['FI'], netzwerk: 'Netflix', geholtAm: '2026-12-25' })
  schreibe('public/data/cartoons.json', [clash(292014), clash(291977)].map((e) => alsTitel(e as never)))
  schreibe('data/cartoons.json', datei(clash(292014), clash(291977)))
  const davor = umzug().length
  schreibeCartoons()
  pruefe('doppelte Ankündigung: die weggelassene zieht um', umzug().slice(davor), [[-292014, -291977]])

  schreibe('data/cartoons.json', datei(RUBBLE_WEG, SIDESHOW(345849)))
  schreibeCartoons()
  pruefe('der bleibende fehlt bei TMDB: der andere steht wieder da, das Paar dreht sich um', [ids(), umzug()[0]], [[-345849, -986277], [-914875, -986277]])
}

const film = (tmdbId: number, titleOrig: string, jahr: number, laufzeit: number, o: object = {}) => ({
  id: -(100_000_000 + tmdbId),
  tmdbId,
  titleOrig,
  sprache: 'en',
  jahr,
  start: `${jahr}-01-16`,
  laufzeit,
  genres: ['Animation'],
  anbieterDe: ['WOW'],
  land: ['US'],
  studios: ['Studio'],
  stimmen: 300,
  geholtAm: '2026-12-25',
  ...o,
})
const ANIMATRIX = film(55931, 'The Animatrix', 2003, 102, { titleDe: 'Animatrix' })
const GOTHAM = film(13851, 'Batman: Gotham Knight', 2008, 76)
const FIREHEART = film(778810, 'Fireheart', 2022, 88)

async function pruefeFilme(): Promise<void> {
  console.log('\nFilme:')
  const { schreibeAnimationsfilme } = await import('./bau/animationsfilme.ts')
  const { filmTitel } = await import('./bau/animationsfilme.ts')
  const mitSeite = (f: object, slug: string) => ({ ...filmTitel(f as never, '2026-12-25'), slug })
  schreibe('public/data/animationsfilme.json', [mitSeite(ANIMATRIX, 'animatrix-100055931'), mitSeite(GOTHAM, 'batman-gotham-knight-100013851'), mitSeite(FIREHEART, 'fireheart-100778810')])
  schreibe('data/animationsfilme.json', datei(ANIMATRIX, GOTHAM, FIREHEART))
  const anime = [
    { id: 1303, titleEn: 'The Animatrix', titleRomaji: 'Animatrix', jpYear: 2003, format: 'OVA', episodes: 9, runtimeMin: 11, streams: [] },
    { id: 4094, titleEn: 'Batman: Gotham Knight', titleRomaji: 'Batman: Gotham Knight', jpYear: 2008, format: 'OVA', episodes: 6, runtimeMin: 13, streams: [] },
    { id: 10900001, titleEn: 'Batman: Gotham Knight', titleRomaji: 'Batman: Gotham Knight', jpYear: 2008, format: 'OVA', episodes: 6, runtimeMin: 13, streams: [] },
  ] as unknown as Title[]
  const davor = umzug().length
  schreibeAnimationsfilme(anime)
  pruefe('ein Film, der als Anime geführt wird, zieht dorthin um; AniList vor aniSearch', umzug().slice(davor), [[-100055931, 1303], [-100013851, 4094]])
  pruefe('der Film ohne Seite bleibt im Bestand, seine Adresse im Gedächtnis', [lies<Title[]>('public/data/animationsfilme.json', []).map((t) => [t.id, t.slug]), alteSeiten().filter(([id]) => id === -100778810)], [[[-100778810, '']], [[-100778810, 'fireheart-100778810']]])
  /* Der Film fiel schon in einem früheren Bau weg: Das Gedächtnis der Adressen belegt, dass es ihn gab. */
  schreibe('data/cartoon-umzug.json', [])
  schreibeAnimationsfilme(anime)
  pruefe('früher weggefallen, nur noch im Gedächtnis der Adressen: zieht nachträglich um', umzug(), [[-100055931, 1303], [-100013851, 4094]])
  /* Der Anime-Eintrag ändert seine Laufzeit: der Film kommt deshalb nicht zurück. */
  schreibeAnimationsfilme(anime.map((t) => ({ ...t, runtimeMin: 90 })))
  pruefe('einmal Anime bleibt Anime', lies<Title[]>('public/data/animationsfilme.json', []).map((t) => t.id), [-100778810])
  schreibeAnimationsfilme([])
  pruefe('ohne den Anime erscheint der Film wieder', lies<Title[]>('public/data/animationsfilme.json', []).length, 3)
}

/** „Shangri-La Frontier“ Staffel 3 und „MegaMan: NT Warrior AXESS“ wechselten im Dezember 2026 hinter den Umschalter „ohne Synchro“. */
async function pruefeAnime(): Promise<void> {
  console.log('\nAnime:')
  const { schreibeListen } = await import('./bau/13-3-listen.ts')
  const anime = (id: number, slug: string) => ({ id, slug, titleRomaji: slug, genres: [], streams: [] })
  schreibe('data/kennungen.json', { titel: [[16768, 189323], [1819, 2108], [21, 900100]] })
  schreibe('data/alte-seiten.json', [])
  schreibe('public/data/titles.json', [anime(189323, 'shangri-la'), anime(2108, 'megaman'), anime(900100, 'bleibt')])
  schreibeListen({ slim: [anime(900100, 'bleibt')] as never, tmdbTitles: {}, releases: [], titles: new Map(), istTot: () => false })
  pruefe('ein Anime ohne Seite: seine Adresse trägt unsere Kennung', alteSeiten(), [[189323, '16768'], [2108, '1819']])
}

async function pruefeRegeln(): Promise<void> {
  console.log('\nRegeln:')
  const { mitNeuenUmzuegen, neuAngelegte } = await import('./bau/umzug.ts')
  const { filmUmzuege } = await import('./bau/film-umzug.ts')
  const { alteSeitenAdressen, ladeAlteSeiten, ladeEigeneAk, merkeAlteSeiten, verlasseneSeiten } = await import('./lib/alte-seiten.ts')
  pruefe('Kette: das Ziel zieht selbst weiter, beide zeigen auf das Ende', mitNeuenUmzuegen([[-900001, -900002], [-900005, 7]], [[-900002, 900100], [-900001, -900009]]), [[-900001, 900100], [-900005, 7], [-900002, 900100]])
  pruefe('ein Ringschluss hält an', mitNeuenUmzuegen([[-900001, -900002]], [[-900002, -900001]]).length, 2)
  pruefe('beide stehen auf der Seite: das Paar bleibt, wie es ist', mitNeuenUmzuegen([[-900001, -900002]], [], new Set([-900001, -900002])), [[-900001, -900002]])
  pruefe('ein Umzug zum Anime dreht sich nie um', mitNeuenUmzuegen([[-900001, 900100]], [], new Set([-900001])), [[-900001, 900100]])

  const t = (id: number, titleEn: string, jpYear?: number) => ({ id, titleEn, jpYear }) as Title
  const neu = (alt: Title, jetzt: Title[], roh: object = {}) => neuAngelegte([alt], roh, jetzt)
  pruefe('neu angelegt: gleicher Name und gleiches Jahr', neu(t(-900001, 'Insel', 2020), [t(-900002, 'Insel', 2019), t(-900003, 'Insel', 2020), t(-900004, 'Berg', 2020)]), [[-900001, -900003]])
  pruefe('zwei gleichnamige: kein Nachfolger geraten', neu(t(-900001, 'Insel', 2020), [t(-900003, 'Insel', 2020), t(-900004, 'Insel', 2020)]), [])
  pruefe('steht noch in den Rohdaten (nur nicht mehr aufgenommen): kein Nachfolger', neu(t(-900001, 'Insel', 2020), [t(-900003, 'Insel', 2020)], { '-900001': {} }), [])
  pruefe('ohne Jahr kein Nachfolger', neu(t(-900001, 'Insel'), [t(-900003, 'Insel')]), [])

  const index = { tmdbIds: new Set([900001, 900002]), nachName: new Map() }
  const tmdb = { 11: { tmdbId: 900001, kind: 'movie' }, 12: { tmdbId: 900002, kind: 'movie' }, 13: { tmdbId: 900002, kind: 'movie' }, 14: { tmdbId: 900001, kind: 'tv' }, 15: { tmdbId: 900001, kind: 'movie' } }
  pruefe('über die Filmkennung: nur ausgelieferte Anime, bei zweien kein Paar', filmUmzuege([film(900001, 'A', 2000, 90), film(900002, 'B', 2000, 90), film(900003, 'C', 2000, 90)] as never, index, [11, 12, 13, 14].map((id) => t(id, 'x')), tmdb), [[-100900001, 11]])

  const ak = new Map([[900100, 21], [900101, 22]])
  const s = (id: number, slug = '') => ({ id, slug })
  pruefe('Anime unter unserer Kennung, westliche unter ihrem Namen; bekannte und heutige nicht noch einmal', verlasseneSeiten([s(900100, 'x'), s(900101, 'y'), s(-900001, 'alt'), s(-900002, 'schon'), s(-900003), s(-900004, 'bleibt')], [s(900101, 'y neu'), s(-900001, 'neu'), s(-900004, 'bleibt')], [[-900002, 'schon']], ak), [[900100, '21'], [-900001, 'alt']])

  /* Die Seite eines zusammengeführten Anime stand unter seiner eigenen Kennung (22), nicht unter der des Nachfolgers. */
  schreibe('data/kennungen.json', { titel: [[21, 900100], [22, 900101, 0, 21]] })
  schreibe('data/alte-seiten.json', [[-900002, 'schon']])
  merkeAlteSeiten([s(900100, 'x'), s(900101, 'y'), s(900102, 'ohne Kennung')], [s(900100, 'x')])
  pruefe('das Gedächtnis wächst um die verlassene Seite; ohne unsere Kennung gab es keine', [ladeAlteSeiten(), [...ladeEigeneAk()]], [[[-900002, 'schon'], [900101, '22']], [[900100, 21], [900101, 22]]])

  const akVon = (id: number) => (id < 0 ? id : ({ 900100: 21, 900101: 22, 900102: 22, 900103: 23 })[id]!)
  pruefe('Ziel: er selbst, sein Nachfolger, die zusammengeführte Kennung; ohne Ziel keine Weiterleitung', alteSeitenAdressen([[-900001, 'umbenannt'], [-900002, 'doppelt'], [-900003, 'film'], [-900004, 'ohne-seite'], [-900005, 'geloescht'], [900102, '24'], [900100, '21'], [900103, '23']], {
    umzug: [[-900002, -900001], [-900003, 900101]],
    akVon,
    imBestand: new Set([-900001, -900004, 21, 22]),
    westlicheSeiten: new Map([[-900001, 'heute-900001']]),
  }).map((a) => [a.von, a.ak, a.adresse]), [
    ['umbenannt', -900001, 'heute-900001'], ['doppelt', -900001, 'heute-900001'], ['film', 22, '22'], ['ohne-seite', -900004, '-900004'], ['24', 22, '22'], ['21', 21, '21'],
  ])
}

async function pruefeGruende(): Promise<void> {
  console.log('\nGründe:')
  const { abgangsGrund } = await import('./lib/bestand-seiten.ts')
  const grund = abgangsGrund(datei({ ...ABGEMELDET, tmdbTot: '2026-11-12' } as never, MICKEY, { ...WINNIE, anbieterDe: [], studios: [] } as never) as never, datei({ ...GOTHAM, laufzeit: 5, stimmen: 1 } as never, FIREHEART) as never, '2027-01-02')
  pruefe('Serie: gelöscht und ohne Beleg sind Gründe, belegt oder spurlos nicht', [-341401, -228674, -205118, -900001].map(grund), ['TMDB hat den Eintrag gelöscht', 'kein Anbieter, Sender oder Studio mehr', undefined, undefined])
  pruefe('Film: die Aufnahmeregel ist ein Grund, aufgenommen oder spurlos nicht', [-100013851, -100778810, -100900001].map(grund), ['Film nicht mehr aufgenommen (kurz)', undefined, undefined])

  const { seitenOhneWeiterleitung } = await import('./lib/bestand-seiten.ts')
  const viele = Array.from({ length: 22 }, (_, i) => ({ id: -900100 - i, slug: `weg-${i}`, titleEn: `Weg ${i}` }))
  const meldung = seitenOhneWeiterleitung({ vorher: viele, jetzt: [], erreichbar: new Set(), umzug: [], alteSeiten: [], akJeTitel: new Map(), grund: (id) => (id === -900100 ? 'bekannt' : undefined) })
  pruefe('Massenabgang: 20 Zeilen und der Rest als Zahl, Bekanntes getrennt', [meldung.auffaellig.length, meldung.auffaellig.at(-1), meldung.erklaert], [21, '… und 1 weitere', ['Titelseite ohne Weiterleitung: Weg 0 (/t/weg-0/) – bekannt']])

  const { animeFilmIndex, animeZwillingeNachName } = await import('./lib/animationsfilm-zwilling.ts')
  const anime = (id: number, titleEn: string, jpYear: number, titleRomaji?: string) => ({ id, titleEn, titleRomaji, jpYear, format: 'MOVIE', runtimeMin: 102 }) as unknown as Title
  const index = animeFilmIndex([anime(900001, 'The Animatrix', 2003, 'Animatrix'), anime(900002, 'Animatrix', 2010), anime(900003, 'Animatrix', 2004), anime(900004, 'Matrix', 2003)], {})
  pruefe('Zwillinge nach Name: beide Namen des Films, nur passendes Jahr, je einmal', animeZwillingeNachName(ANIMATRIX as never, index).map((t) => t.id), [900001, 900003])
}

try {
  await pruefeSerien()
  await pruefeFilme()
  await pruefeAnime()
  await pruefeRegeln()
  await pruefeGruende()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAbgegangene Seiten: jede führt weiter.')
process.exit(verletzt ? 1 : 0)
