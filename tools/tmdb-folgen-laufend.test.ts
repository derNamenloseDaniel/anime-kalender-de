/**
 * Serien mit künftigem Folgentermin bei uns sind laufend, egal was TMDB oder die Folgenzahl sagen: nach 6 Tagen fällig und vor allem anderen dran.
 * Echter Lauf von `fetch-tmdb-folgen.ts` gegen eine Kulisse (Attrappe `tools/tmdb-folgen-mock.mjs`, feste Uhr 24.10.2026) mit den Fällen vom 02.01.2027:
 * Kuroshitsuji (TV-Wiederholung, TMDB ohne künftiges Datum), Akuyaku Reijou Tensei Oji-san (kein Anbieter), One Piece (keine Folgenzahl, nie geholt).
 * Aufruf: `npm run check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/tmdb-folgen-mock.mjs')).href

const ONE_PIECE = 21
const KUROSHITSUJI = 4898
const AKUYAKU = 172453
const DAIMA = 170083
const NARUTO = 1735
const CHAINSAW = 127230
const ALT = 20613

const titel = (id: number, episodes: number | undefined, anbieter = true) => ({
  id,
  titleRomaji: `Kulisse ${id}`,
  format: 'TV',
  ...(episodes ? { episodes } : {}),
  streams: anbieter ? [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}` }] : [],
})
const katalog = [titel(ALT, 24), titel(ONE_PIECE, undefined), titel(KUROSHITSUJI, 24), titel(AKUYAKU, 12, false), titel(DAIMA, 20), titel(NARUTO, 500), titel(CHAINSAW, 12)]

/* TMDB führt bei keiner ein Datum ab heute: weder `terminFaellig` noch die Grundfrist greifen. */
const eintrag = (tmdbId: number, geholtAm: string) => ({ tmdbId, geholtAm, staffeln: 1, folgen: [{ s: 1, e: 1, titel: 'Der Anfang', en: 'Ep 1', datum: '2020-04-01', minuten: 24 }] })
const bestand = {
  [ALT]: eintrag(1000 + ALT, '2026-08-01'),
  [KUROSHITSUJI]: eintrag(1000 + KUROSHITSUJI, '2026-10-10'),
  [AKUYAKU]: eintrag(1000 + AKUYAKU, '2026-10-05'),
  [DAIMA]: eintrag(1000 + DAIMA, '2026-10-19'),
  [NARUTO]: eintrag(1000 + NARUTO, '2026-10-10'),
  [CHAINSAW]: eintrag(1000 + CHAINSAW, '2026-10-10'),
}
const tmdbTitles = Object.fromEntries(katalog.map((t) => [String(t.id), { tmdbId: 1000 + t.id, kind: 'tv' }]))

const release = (titleId: number, datum: string, releaseType = 'weekly') => ({ slug: `k-${titleId}-${datum}`, titleId, releaseType, platform: 'tv', year: 2026, schedule: { firstEpisodeDate: datum, episodeCount: 1 }, sources: ['https://example.org'] })
const releases = [
  release(ONE_PIECE, '2026-10-24'),
  release(KUROSHITSUJI, '2026-11-20'),
  release(AKUYAKU, '2026-10-30'),
  release(DAIMA, '2026-10-25'),
  release(NARUTO, '2026-10-01'),
  release(CHAINSAW, '2026-12-01', 'disc'),
]

function laufe(argumente: string[], schluessel = 'test'): { abrufe: string; quellen: string; fehler?: string } {
  const kulisse = mkdtempSync(join(tmpdir(), 'tmdb-folgen-laufend-'))
  const schreibe = (pfad: string, inhalt: unknown): void => {
    mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
    writeFileSync(join(kulisse, pfad), JSON.stringify(inhalt))
  }
  try {
    schreibe(join('public', 'data', 'titles.json'), katalog)
    schreibe(join('public', 'data', 'releases.json'), releases)
    schreibe(join('data', 'tmdb-titles.json'), tmdbTitles)
    schreibe(join('data', 'tmdb-folgen.json'), bestand)
    writeFileSync(join(kulisse, 'abrufe.txt'), '')
    const lauf = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-tmdb-folgen.ts'), ...argumente], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, AK_ROOT: kulisse, TMDB_API_KEY: schluessel },
    })
    const abrufe = readFileSync(join(kulisse, 'abrufe.txt'), 'utf8').trim().split('\n').join(',')
    const quellen = Object.keys(JSON.parse(readFileSync(join(kulisse, 'data/source-health.json'), 'utf8')) as object).join(',')
    return { abrufe, quellen, ...(lauf.status === 0 ? {} : { fehler: `Lauf endet mit ${lauf.status}: ${lauf.stderr.slice(-300)}` }) }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}

/* Reihenfolge: nie geholt, dann ältester Stand; DAIMA (5 Tage), Naruto (Termin vorbei) und Chainsaw Man (nur Disc) laufen nicht mit. */
const LAUFEND = [1000 + ONE_PIECE, 1000 + AKUYAKU, 1000 + KUROSHITSUJI].join(',')
const faelle: [string, string[], string][] = [
  ['Wochenlauf: laufende vor den Grundfälligen', ['--limit', '10'], `${LAUFEND},${1000 + ALT}`],
  ['Wochenlauf: Obergrenze bleibt', ['--limit', '2'], [1000 + ONE_PIECE, 1000 + AKUYAKU].join(',')],
  ['Tageslauf: nur laufende', ['--nur-laufende'], LAUFEND],
  ['Tageslauf: Obergrenze bleibt', ['--nur-laufende', '--limit', '1'], String(1000 + ONE_PIECE)],
]
const fehler = faelle.flatMap(([name, argumente, erwartet]) => {
  const e = laufe(argumente)
  if (e.fehler) return [`${name}: ${e.fehler}`]
  return e.abrufe === erwartet ? [] : [`${name}: Abrufe ${e.abrufe || '(keine)'}, erwartet ${erwartet}`]
})

/* Der Teilabruf meldet unter eigenem Namen, sonst verdeckt er einen ausgefallenen Wochenlauf (so ausgefallen seit dem 28.12.2026). */
for (const [argumente, schluessel, erwartet] of [
  [['--limit', '1'], 'test', 'tmdb-folgen'],
  [['--nur-laufende', '--limit', '1'], 'test', 'tmdb-folgen-laufend'],
  [[], '', 'tmdb-folgen'],
  [['--nur-laufende'], '', 'tmdb-folgen-laufend'],
] as [string[], string, string][]) {
  const { quellen } = laufe(argumente, schluessel)
  if (quellen !== erwartet) fehler.push(`Quelle bei „${argumente.join(' ')}“${schluessel ? '' : ' ohne Schlüssel'}: ${quellen}, erwartet ${erwartet}`)
}

const skript = (JSON.parse(readFileSync(join(wurzel, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts['data:cartoon-reihen']!
if (!skript.includes('fetch-tmdb-folgen.ts --nur-laufende')) fehler.push(`data:cartoon-reihen holt die laufenden Serien nicht mit: ${skript}`)

if (fehler.length) {
  console.error(`FEHL tmdb-folgen-laufend: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('tmdb-folgen-laufend: Serien mit künftigem Termin nach 6 Tagen zuerst, Obergrenze gehalten, Tageslauf nimmt nur sie.')
