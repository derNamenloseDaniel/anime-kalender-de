/**
 * Filmreihen im Bau, über die echten Aufrufer: `schreibeZusatzdateien` setzt die Reihe in `animationsfilme.json` und schreibt die Glieder nach
 * `franchises.json`, DD-15 hält die Filme für bekannte Titel, und die Titelseite eines Films trägt seine Reihe in den Startdaten.
 * Wegwerf-Wurzel (`AK_ROOT`), erfundene Eingaben.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Franchises, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'film-reihen-'))
process.env.AK_ROOT = wurzel
const schreibe = (datei: string, inhalt: unknown): void => writeFileSync(join(wurzel, ...datei.split('/')), JSON.stringify(inhalt))
const lies = <T>(datei: string): T => JSON.parse(readFileSync(join(wurzel, ...datei.split('/')), 'utf8')) as T
const oeffentlich = (name: string): string => `${['public', 'data'].join('/')}/${name}.json`
const id = (tmdb: number): number => -(100_000_000 + tmdb)

const film = (tmdbId: number, jpStart: string) => ({ id: id(tmdbId), tmdbId, slug: `film-${tmdbId}`, titleDe: `Film ${tmdbId}`, format: 'MOVIE', jpYear: Number(jpStart.slice(0, 4)), jpStart, westlich: true, genres: [], keywords: [], streams: [], dubConfidence: 'low' })
const roh = (tmdbId: number, reihe?: number) => ({ id: id(tmdbId), tmdbId, titleOrig: 'x', genres: [], anbieterDe: [], land: [], geholtAm: '2026-12-27', ...(reihe ? { reihe: { id: reihe, name: 'R' } } : {}) })
const anime = (nr: number, mehr: object = {}) => ({ id: nr, slug: String(nr), titleRomaji: `Anime ${nr}`, titleDe: `Anime ${nr}`, format: 'MOVIE', jpYear: 2015, jpStart: '2015-01-01', genres: [], keywords: [], streams: [], dubConfidence: 'high', ...mehr }) as unknown as Title

/* Reihe 50: drei Filme (der dritte künftig, 2023+ ohne Beleg), ein vierter wird nicht ausgeliefert. Reihe 60: ein Film und ein Anime hinter dem Schalter. Reihe 70: allein. */
const FILME = [film(900003, '2099-06-16'), film(900002, '2024-05-31'), film(900010, '2020-01-01'), { ...film(900020, '2019-01-01'), franchiseId: -77 }, film(900001, '2018-12-06')]
const ROH = [roh(900001, 50), roh(900002, 50), roh(900003, 50), roh(900004, 50), roh(900010, 60), roh(900011, 60), roh(900020, 70)]

try {
  for (const ordner of ['data/cache', 'data/curated', 'public/data', 'dist/data']) mkdirSync(join(wurzel, ...ordner.split('/')), { recursive: true })
  for (const name of ['kino-ankuendigungen', 'folgen-hinweise', 'anisearch-ids-hand', 'ohne-synchro-von-hand', 'synchron-forum-treffer']) writeFileSync(join(wurzel, 'data', `${name}.yaml`), '[]\n')
  schreibe(oeffentlich('animationsfilme'), FILME)
  schreibe(oeffentlich('ohne-synchro'), [anime(900501)])
  schreibe('data/animationsfilme.json', Object.fromEntries(ROH.map((f) => [String(f.id), f])))
  schreibe('data/tmdb-titles.json', { 900501: { tmdbId: 900011, kind: 'movie' } })
  const { schreibeZusatzdateien } = await import('./bau/13-4-zusatzdateien.ts')
  const { ordneFilmReihen } = await import('./bau/film-reihen.ts')
  const { auslieferungsInvarianten } = await import('./bau/auslieferung-pruefen.ts')
  const { ladeTitelStartBauer } = await import('./lib/titel-start-seite.ts')
  const slim = [anime(900502)]
  const still = console.log
  console.log = () => undefined
  schreibeZusatzdateien({ titles: new Map(slim.map((t) => [t.id, t])), anisearch: {}, slim: slim as never, verschoben: [], releases: [], synopses: {}, jpStartAnzeige: new Map() })
  console.log = still

  const reiheJe = () => Object.fromEntries(lies<Title[]>(oeffentlich('animationsfilme')).map((t) => [String(t.tmdbId), t.franchiseId ?? null]))
  const R = id(900003)
  const SOLL = { 900001: R, 900002: R, 900003: R, 900010: 900501, 900020: null }
  pruefe('animationsfilme.json: drei Filme eine Reihe, einer beim Anime-Zwilling, der einzelne verliert eine alte Reihe', reiheJe(), SOLL)
  const reihen = lies<Franchises>(oeffentlich('franchises'))
  const kurz = Object.fromEntries(Object.entries(reihen).map(([k, l]) => [k, l.map((m) => m.id)]))
  pruefe('franchises.json: beide Reihen nach Kinostart, der nicht ausgelieferte Teil fehlt', kurz, { [R]: [900001, 900002, 900003].map(id), 900501: [900501, id(900010)] })
  pruefe('westliche Filme ohne „ohne Synchro“, der Katalogtitel behält es', Object.values(reihen).flat().filter((m) => m.ohneSynchro).map((m) => m.id), [900501])
  pruefe('DD-15: jedes Glied ist ein bekannter Titel', auslieferungsInvarianten([]).filter((f) => f.includes('kein bekannter Titel')), [])

  /* Die Titelseite liest die ausgelieferten Dateien unter dist/data. */
  for (const name of ['animationsfilme', 'franchises']) schreibe(`dist/data/${name}.json`, lies(oeffentlich(name)))
  const start = ladeTitelStartBauer()(id(900002))
  pruefe('Titelseite des Films: Reihe und Titel aller Teile in den Startdaten', [start?.reihe.map((m) => m.id), start?.titles.map((t) => t.id).sort()], [[900001, 900002, 900003].map(id), [900001, 900002, 900003].map(id).sort()])

  schreibe('data/animationsfilme.json', {})
  const ohneRoh = ordneFilmReihen([])
  pruefe('ohne Rohdatei bleibt der letzte Stand', [reiheJe(), ohneRoh.length], [SOLL, 4])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) {
  console.log(`VERSTÖSSE: ${verletzt}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
