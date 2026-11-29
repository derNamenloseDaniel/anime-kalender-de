/**
 * Zusicherungen zu den eingefrorenen AniList-Medien (`data/stammdaten/anilist-by-id-eingefroren.json`, 29.11.2026): Transformers The Movie (2265)
 * und Transformers Generation 1 (2268) liefert AniList nicht mehr (404), sie standen nur noch im Abruf-Cache. Ohne Cache-Eintrag fielen sie aus dem
 * Datensatz (Verlustriegel, Bau der Oracle-VM). Läuft gegen eine Wegwerf-Wurzel (`AK_ROOT`) mit der echten Datei; Teil von `check:logic`.
 *
 * Aufruf: npx tsx pipeline/check-by-id-eingefroren.ts
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { AniListMedia } from './lib/anilist.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const repo = join(import.meta.dirname, '..')
const wurzel = mkdtempSync(join(tmpdir(), 'by-id-eingefroren-'))
mkdirSync(join(wurzel, 'data', 'stammdaten'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'cache'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
copyFileSync(join(repo, 'data', 'stammdaten', 'anilist-by-id-eingefroren.json'), join(wurzel, 'data', 'stammdaten', 'anilist-by-id-eingefroren.json'))
for (const datei of ['ohne-synchro-von-hand.yaml', 'kino-ankuendigungen.yaml', 'fanservice-urteil.yaml', 'anisearch-ids-hand.yaml']) copyFileSync(join(repo, 'data', datei), join(wurzel, 'data', datei))
writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
process.env.AK_ROOT = wurzel

const medium = (id: number, name: string, format = 'TV'): AniListMedia =>
  ({
    id,
    idMal: null,
    title: { romaji: name, english: name, native: null },
    format,
    status: 'FINISHED',
    episodes: 12,
    duration: 24,
    season: 'FALL',
    seasonYear: 1984,
    startDate: { year: 1984, month: 9, day: 17 },
    genres: [],
    tags: [],
    externalLinks: [],
    studios: { nodes: [] },
    coverImage: { large: null, extraLarge: null },
    bannerImage: null,
    averageScore: null,
    isAdult: false,
    description: null,
    countryOfOrigin: 'JP',
  }) as unknown as AniListMedia

try {
  const { mischeById, ladeByIdEingefroren, BY_ID_EINGEFROREN_DATEI } = await import('./lib/by-id-eingefroren.ts')

  // Mischen: drei Kennungen, die mittlere in beiden (der Cache gewinnt), eine nur eingefroren
  const gemischt = mischeById({ 1: medium(1, 'cache-1'), 2268: medium(2268, 'cache-2268'), 7: medium(7, 'cache-7') }, { 2265: medium(2265, 'eingefroren-2265'), 2268: medium(2268, 'eingefroren-2268') })
  pruefe('Mischen: nur eingefrorene Kennung kommt dazu', gemischt['2265']?.title.romaji === 'eingefroren-2265')
  pruefe('Mischen: der Cache gewinnt bei gleicher Kennung', gemischt['2268']?.title.romaji === 'cache-2268')
  pruefe('Mischen: nichts geht verloren', Object.keys(gemischt).sort().join() === '1,2265,2268,7', Object.keys(gemischt))
  pruefe('Mischen: ohne eingefrorene Medien bleibt der Cache gleich', JSON.stringify(mischeById({ 1: medium(1, 'a') }, {})) === JSON.stringify({ 1: medium(1, 'a') }))

  // Die echte Datei
  const eingefroren = ladeByIdEingefroren()
  pruefe(`Datei ${BY_ID_EINGEFROREN_DATEI}: 2265 und 2268 stehen drin`, ['2265', '2268'].every((k) => k in eingefroren), Object.keys(eingefroren))
  const falsch = Object.entries(eingefroren).filter(([k, m]) => String(m.id) !== k || !m.title?.romaji || !m.format || m.isAdult)
  pruefe('Datei: Schlüssel = Kennung des Mediums, Name und Format da, nicht für Erwachsene', falsch.length === 0, falsch.map(([k]) => k))
  const kopf = JSON.parse(readFileSync(join(repo, BY_ID_EINGEFROREN_DATEI), 'utf8')) as { eingefrorenAm?: string; quelle?: string }
  pruefe('Datei: Zeitpunkt und Quelle stehen im Kopf', Boolean(kopf.eingefrorenAm && kopf.quelle))

  // Bau: ladeQuellen mit einem Cache, der die beiden nicht kennt
  writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), JSON.stringify({ 900001: medium(900001, 'Probe') }))
  const { ladeQuellen } = await import('./bau/01-quellen.ts')
  const q = ladeQuellen()
  pruefe('ladeQuellen: beide eingefrorenen Medien kommen neben dem Cache an', Object.keys(q.byAniId).sort().join() === '2265,2268,900001', Object.keys(q.byAniId))
  const { baueTitel } = await import('./bau/02-titel.ts')
  const mit = baueTitel({ byMal: {}, confidenceRaw: {}, byAniId: q.byAniId }).titles
  pruefe('baueTitel: beide Titel bleiben im Bestand (ohne Cache-Eintrag)', mit.has(2265) && mit.has(2268), [...mit.keys()])

  // Ein OVA teilt den TMDB-Serien-Schlüssel mit dem eingefrorenen TV-Medium 2268: es erbt ihn nicht (`sperreSerienTreffer` sieht die Mischung, nicht nur den Cache)
  writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), JSON.stringify({ 900002: medium(900002, 'Anderer Name', 'OVA') }))
  writeFileSync(join(wurzel, 'data', 'tmdb-titles.json'), JSON.stringify({ 900002: { tmdbId: 55, kind: 'tv', nameDe: 'Serie' }, 2268: { tmdbId: 55, kind: 'tv', nameDe: 'Serie' } }))
  const geteilt = ladeQuellen()
  pruefe('sperreSerienTreffer: das OVA erbt den Serien-Treffer des eingefrorenen TV-Mediums nicht', geteilt.tmdbTitles['900002'] === undefined && geteilt.tmdbMehrdeutig.has('900002'), Object.keys(geteilt.tmdbTitles))
  pruefe('sperreSerienTreffer: das eingefrorene TV-Medium behält seinen Treffer', geteilt.tmdbTitles['2268'] !== undefined)
  rmSync(join(wurzel, 'data', 'tmdb-titles.json'))

  // Ein Cache-Eintrag schlägt die Datei
  writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), JSON.stringify({ 2265: medium(2265, 'Frisch aus dem Abruf') }))
  const frisch = ladeQuellen().byAniId['2265']
  pruefe('ladeQuellen: ein frischer Cache-Eintrag schlägt das eingefrorene Medium', frisch?.title.romaji === 'Frisch aus dem Abruf', frisch?.title)

  // Die Notbremse gilt dem Cache, nicht der Mischung: ohne Cache bricht der Bau weiter ab (sonst baute ein leerer Cache einen Datensatz aus zwei Titeln)
  writeFileSync(join(wurzel, 'data', 'cache', 'anilist-by-id.json'), '{}')
  writeFileSync(join(wurzel, 'probe-leerer-cache.mjs'), `const { ladeQuellen } = await import(${JSON.stringify(pathToFileURL(join(repo, 'pipeline', 'bau', '01-quellen.ts')).href)})\nladeQuellen()\nconsole.log('KEIN ABBRUCH')\n`)
  const kind = spawnSync(process.execPath, ['--import', 'tsx', join(wurzel, 'probe-leerer-cache.mjs')], { cwd: repo, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 120000 })
  pruefe('Notbremse: leerer Cache bricht den Bau ab, auch mit eingefrorenen Medien', kind.status === 1 && /data\/cache\/ ist leer/.test(kind.stderr) && !kind.stdout.includes('KEIN ABBRUCH'), { status: kind.status, stderr: kind.stderr.slice(0, 200) })
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`check-by-id-eingefroren: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-by-id-eingefroren: ok')
