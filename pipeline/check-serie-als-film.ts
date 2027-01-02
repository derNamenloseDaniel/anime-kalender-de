/**
 * Zusicherung: Ein Werk, das TMDB als Film und als Serie führt (N234, Revolting Rhymes), steht nur als Film da; die Angebote der Serie stehen
 * am Film, ihre alten Adressen führen zu ihm. Läuft in einer Wegwerf-Wurzel (`AK_ROOT`).
 * Aufruf: `npx tsx pipeline/check-serie-als-film.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { FilmRoh } from './lib/animationsfilm-roh.ts'
import type { CartoonEintrag } from './lib/cartoons.ts'
import type { Title } from '../shared/types.ts'
import type { SynopsisEintrag } from './bau/13-1-anreichern.ts'

const SERIE = -76718
const FILM = -100430162
const APPLE = 'https://tv.apple.com/de/show/test'

const wurzel = mkdtempSync(join(tmpdir(), 'serie-als-film-'))
process.env.AK_ROOT = wurzel
const schreibe = (name: string, inhalt: unknown): void => writeFileSync(join(wurzel, name), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
for (const ordner of ['data/curated', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
// grundlagen.ts liest diese zwei Handdateien schon beim Import.
for (const name of ['data/kino-ankuendigungen.yaml', 'data/anisearch-ids-hand.yaml']) schreibe(name, '[]')

const { mitHandkorrekturen } = await import('./lib/cartoon-aufnahme.ts')
const { schreibeAnimationsfilme } = await import('./bau/animationsfilme.ts')
const { ergaenzeFilmWege } = await import('./bau/film-wege.ts')
const { alteAdressen } = await import('./lib/seiten-umleitungen.ts')
const { mitSerienAngeboten } = await import('./lib/serie-als-film.ts')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)}`)
}

const serie = (id: number, titleEn: string) => ({ id, titleEn, genres: [], anbieterDe: [] }) as unknown as CartoonEintrag
const film = (id: number, titleOrig: string): FilmRoh => ({
  id,
  tmdbId: -id - 100_000_000,
  titleOrig,
  sprache: 'en',
  jahr: 2017,
  start: '2017-10-11',
  laufzeit: 60,
  genres: ['Animation'],
  anbieterDe: ['Netflix'],
  land: ['GB'],
  studios: ['Studio'],
  stimmen: 500,
  geholtAm: '2027-01-01',
  jw: [{ anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/1' }],
})

console.log('Serie als Film:')
pruefe('die Serie fällt aus den Rohdaten, eine andere bleibt', Object.keys(mitHandkorrekturen({ [SERIE]: serie(SERIE, 'Revolting Rhymes'), '-5': serie(-5, 'Andere') })), ['-5'])

schreibe('data/animationsfilme.json', { [FILM]: film(FILM, 'Revolting Rhymes'), '-100000007': film(-100000007, 'Anderer Film') })
schreibe('data/justwatch-audio.json', { [SERIE]: { angebote: [{ anbieter: 'Apple TV Store', art: 'BUY', audio: [], url: APPLE }] } })
schreibeAnimationsfilme([])
const filme = (await import('./lib/util.ts')).readJson<Title[]>('public/data/animationsfilme.json', [])
const eintraege: Record<number, SynopsisEintrag> = {}
ergaenzeFilmWege(eintraege, filme)
pruefe('das Angebot der Serie steht als Weg am Film', (eintraege[FILM]?.wege ?? []).map((w) => w.url), [APPLE])
pruefe('am anderen Film nicht', (eintraege[-100000007]?.wege ?? []).map((w) => w.url), [])

/* Zwei Paare und ein Film, der fehlt: Die Tonspur kommt nur mit, wo JustWatch sie nennt. */
const dazu = mitSerienAngeboten(
  {
    '-100000001': film(-100000001, 'Eins'),
    '-100000002': film(-100000002, 'Zwei'),
  },
  {
    '-1': { angebote: [{ anbieter: 'Apple TV Store', art: 'BUY', audio: ['de', 'en'], url: APPLE }] },
    '-2': { angebote: [{ anbieter: 'Rakuten TV', art: 'RENT', audio: ['en'], url: APPLE }] },
  },
  { [-3]: -100000003, [-1]: -100000001, [-2]: -100000002 },
)
pruefe('die Angebote hängen hinter den eigenen, deutscher Ton nur wie gemessen', Object.values(dazu).map((f) => f.jw!.map((a) => [a.anbieter, a.de ?? false])), [
  [['Netflix', false], ['Apple TV Store', true]],
  [['Netflix', false], ['Rakuten TV', false]],
])

const liste = alteAdressen({
  zusammengefuehrt: [],
  cartoonsMitTermin: [],
  cartoonUmzug: [[SERIE, FILM], [-6, -100000007]],
  fruehere: [],
  cartoons: {
    [SERIE]: serie(SERIE, 'Revolting Rhymes'),
    '-6': serie(-6, 'Ohne Seite'),
  },
  akVon: (id) => id,
  westlicheSeiten: new Map([[FILM, 'es-war-einmal-100430162']]),
})
pruefe('die alte Seite führt zur Seite des Films, ohne Filmseite zur Kennung', liste.map((a) => [a.von, a.adresse]), [
  ['revolting-rhymes-76718', 'es-war-einmal-100430162'],
  ['ohne-seite-6', '-100000007'],
])

rmSync(wurzel, { recursive: true, force: true })
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
