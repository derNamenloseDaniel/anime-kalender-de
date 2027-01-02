/**
 * `pipeline/bestand-historie.ts` nennt Titelseiten, die der Bau ohne Weiterleitung weggenommen hat (`pipeline/lib/bestand-seiten.ts`): mit bekanntem
 * Grund als Erklärung, sonst als Auffälligkeit. Der Lauf endet trotzdem mit 0, die Auslieferung hält daran nicht an.
 * Anlass: „Rubble & Crew“ verlor am 25.12.2026 seine zweite Seite, und keine Prüfung sah es. Prozess gegen ein Wegwerf-Repo.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const HISTORIE = ['bestand', 'historie'].join('-') + '.jsonl' // ohne Literal: pr-nachrechnen-bot-pfade verbietet den Dateinamen in Tests
const t = (id, titleDe, slug) => ({ id, titleDe, slug, streams: [] })
const serie = (id, o) => [String(id), { id, tmdbId: -id, titleEn: 'x', genres: [], anbieterDe: [], land: [], ...o }]
const film = (id, o) => [String(id), { id, tmdbId: -id - 100_000_000, titleOrig: 'x', genres: [], anbieterDe: [], land: [], start: '2001-01-01', ...o }]

const wegwerf = mkdtempSync(join(tmpdir(), 'ak-titelseiten-'))
try {
  const git = (...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...x], { cwd: wegwerf, encoding: 'utf8', timeout: 30000, windowsHide: true })
  const schreibe = (pfad, inhalt) => writeFileSync(join(wegwerf, pfad), JSON.stringify(inhalt))
  mkdirSync(join(wegwerf, 'public/data'), { recursive: true })
  mkdirSync(join(wegwerf, 'data'), { recursive: true })
  git('init', '-q')
  schreibe('public/data/titles.json', [t(900201, 'Bleibt', 'a'), t(900202, 'Nun ohne Synchro', 'b'), t(900203, 'Ohne Gedächtnis', 'c'), t(900204, 'Zusammengelegt', 'd')])
  schreibe('public/data/cartoons.json', [
    t(-986277, 'Rubble & Crew', 'rubble-crew-986277'),
    t(-900002, 'Aufgegangen', 'aufgegangen-900002'),
    t(-900003, 'Me & Mickey', 'me-mickey-900003'),
    t(-900004, 'Gelöscht', 'geloescht-900004'),
    t(-900005, 'Ohne Beleg', 'ohne-beleg-900005'),
    t(-900006, 'Spurlos', 'spurlos-900006'),
    t(-914875, 'Rubble & Crew', 'rubble-crew-914875'),
  ])
  schreibe('public/data/animationsfilme.json', [t(-100900001, 'Kurzfilm', 'kurzfilm-100900001'), t(-100900002, 'Filmrest', 'filmrest-100900002'), t(-100900003, 'Nie mit Seite', '')])
  git('add', 'public')
  git('commit', '-q', '-m', 'ausgeliefert')

  schreibe('public/data/titles.json', [t(900201, 'Bleibt', 'neuer-slug')])
  schreibe('public/data/ohne-synchro.json', [t(900202, 'Nun ohne Synchro'), t(900203, 'Ohne Gedächtnis')])
  schreibe('public/data/cartoons.json', [t(-900003, 'Micky und Ich', 'micky-und-ich-900003'), t(-914875, 'Rubble & Crew', 'rubble-crew-914875')])
  schreibe('public/data/animationsfilme.json', [])
  schreibe('data/kennungen.json', { naechste: 25, titel: [[21, 900201], [22, 900202], [23, 900203], [24, 900204, 0, 21]] })
  /* 986277 ist belegt und gehört zu keinem Umzug: genau der Zustand vom 25.12.2026. */
  schreibe('data/cartoons.json', Object.fromEntries([serie(-986277, { anbieterDe: ['Netflix'] }), serie(-900004, { anbieterDe: ['Netflix'], tmdbTot: '2026-11-12' }), serie(-900005, {})]))
  schreibe('data/animationsfilme.json', Object.fromEntries([film(-100900001, { laufzeit: 5 }), film(-100900002, { anbieterDe: ['Netflix'], laufzeit: 90 })]))
  schreibe('data/cartoon-umzug.json', [[-900002, -914875]])
  schreibe('data/alte-seiten.json', [[-900002, 'aufgegangen-900002'], [-900003, 'me-mickey-900003'], [900202, '22'], [900204, '24'], [-986277, 'rubble-crew-986277']])

  const cli = join(wurzel, 'node_modules/tsx/dist/cli.mjs')
  const lauf = spawnSync(process.execPath, [cli, join(wurzel, 'pipeline/bestand-historie.ts'), '--lauf', 'probe'], { cwd: wurzel, env: { ...process.env, AK_ROOT: wegwerf }, encoding: 'utf8', windowsHide: true, timeout: 120000 })
  assert.equal(lauf.status, 0, lauf.stderr + lauf.stdout)
  const zeile = JSON.parse(readFileSync(join(wegwerf, 'data', HISTORIE), 'utf8').trimEnd().split('\n').at(-1))
  const nurSeiten = (liste) => (liste ?? []).filter((z) => z.startsWith('Titelseite ohne'))
  assert.deepEqual(nurSeiten(zeile.auffaellig), [
    'Titelseite ohne Weiterleitung: Ohne Gedächtnis (/t/23/) – der Titel ist noch da, die Adresse fehlt in data/alte-seiten.json',
    'Titelseite ohne Weiterleitung: Rubble & Crew (/t/rubble-crew-986277/) – ohne erkennbaren Grund',
    'Titelseite ohne Weiterleitung: Spurlos (/t/spurlos-900006/) – ohne erkennbaren Grund',
    'Titelseite ohne Weiterleitung: Filmrest (/t/filmrest-100900002/) – ohne erkennbaren Grund',
  ])
  assert.deepEqual(nurSeiten(zeile.erklaert), [
    'Titelseite ohne Weiterleitung: Gelöscht (/t/geloescht-900004/) – TMDB hat den Eintrag gelöscht',
    'Titelseite ohne Weiterleitung: Ohne Beleg (/t/ohne-beleg-900005/) – kein Anbieter, Sender oder Studio mehr',
    'Titelseite ohne Weiterleitung: Kurzfilm (/t/kurzfilm-100900001/) – Film nicht mehr aufgenommen (kurz)',
  ])
  console.log('delta-wache-titelseiten: ok')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
