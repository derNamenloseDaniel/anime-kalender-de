/**
 * Zusicherung: Der echte Seitenbau (`build-share-pages.ts`) schreibt die Weiterleitungen alter Adressen (N59, 25.12.2026). Dazu die Handlung auf den Titelseiten, auch die der Cartoons aus `synopses/c<n>.json` (26.12.2026). Läuft als Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`) mit festen Daten. Aufruf: `npx tsx pipeline/check-seiten-umleitungen-lauf.ts`
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SERIE_VON_HAND } from './lib/cartoon-aufnahme.ts'

/* Ein Paar der Handliste doppelter Cartoons: Der bleibende heißt in den Rohdaten anders als auf der Seite (deutscher Name kommt vom anderen). */
const [WEICHT, BLEIBT] = Object.entries(SERIE_VON_HAND).map(([w, b]) => [Number(w), b])[0]! as [number, number]
const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(repo, 'package.json')).resolve('tsx/cli')
const kulisse = mkdtempSync(join(tmpdir(), 'umleitungen-lauf-'))

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}
function schreibe(pfad: string, inhalt: unknown): void {
  mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
  writeFileSync(join(kulisse, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}

const titel = (id: number, name: string, mehr: object = {}) => ({ id, slug: `s${id}`, titleDe: name, titleRomaji: name, genres: [], streams: [], ...mehr })
const release = { slug: 'w-termin', titleId: -900009, name: 'Cartoon mit Termin', platform: 'netflix', releaseType: 'weekly', year: 2099, sources: ['https://example.org/x'], schedule: { firstEpisodeDate: '2099-01-02', lastEpisodeDate: '2099-01-02', episodeCount: 1 } }

try {
  schreibe('dist/index.html', '<html><head><!-- social:start --><!-- social:end --></head><body><div id="root"></div></body></html>')
  /* Kennungen: Titel 101 → 1, 102 → 2 (mit Seite); 103 → 3 ist in 1 aufgegangen, 104 → 4 in 5 (ohne Seite); Anime des Umzugs: 101. */
  schreibe('data/kennungen.json', { titel: [[1, 101], [2, 102], [3, 103, 0, 1], [4, 104, 0, 5], [5, 105]] })
  schreibe('data/cartoon-umzug.json', [[-900001, 101], [WEICHT, BLEIBT]])
  const roh = (id: number, namen: object) => ({ [id]: { id, genres: [], anbieterDe: [], ...namen } })
  schreibe('data/cartoons.json', { ...roh(-900001, { titleDe: 'Alter Name' }), ...roh(WEICHT, { titleDe: 'Zweitname', titleEn: 'Second' }), ...roh(BLEIBT, { titleEn: 'First' }) })
  schreibe('data/cartoon-alte-adressen.json', [[-900001, 'al-er-name-900001'], [BLEIBT, 'first-alt']])
  const titles = [titel(101, 'Eins'), titel(102, 'Zwei')]
  schreibe('public/data/titles.json', titles)
  schreibe('public/data/titles-core.json', titles)
  schreibe('public/data/cartoons.json', [titel(-900009, 'Cartoon mit Termin', { slug: 'mit-termin-900009', westlich: true }), titel(-900010, 'Cartoon Alt', { slug: 'alt-900010', westlich: true, synopsis: 'Handlung am Titel.' }), titel(BLEIBT, 'Zweitname', { slug: `zweitname${BLEIBT}`, westlich: true })])
  /* 900009 % 32 = 9, 101 % 32 = 5 */
  schreibe('public/data/synopses/c9.json', { '-900009': { de: 'Handlung aus der Cartoon-Gruppe.' } })
  schreibe('public/data/synopses/5.json', { 101: { de: 'Handlung des Anime.' } })
  schreibe('public/data/releases.json', [release])
  schreibe('public/data/meta.json', { belegtCount: 1, platforms: ['netflix', 'unbekannt'] })

  const bauen = () => spawnSync(process.execPath, [tsx, join(repo, 'pipeline/build-share-pages.ts')], { env: { ...process.env, AK_ROOT: kulisse, SITE_URL: 'https://anime-kalender.de/' }, cwd: kulisse, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  const lauf = bauen()
  pruefe('Seitenbau läuft durch', lauf.status === 0, lauf.stderr.slice(-600))
  pruefe('Weiterleitungen: 6 zur Titelseite, 1 zum Panel', lauf.stdout.includes('Weiterleitungen: 6 zur Titelseite, 1 zum Panel'), lauf.stdout)

  const ziel = (von: string): string => {
    const pfad = join(kulisse, 'dist/t', von, 'index.html')
    return existsSync(pfad) ? (/content="0; url=https:\/\/anime-kalender\.de\/([^"]*)"/.exec(readFileSync(pfad, 'utf8'))?.[1] ?? 'keine Weiterleitung') : 'fehlt'
  }
  for (const [name, von, soll] of [
    ['zusammengeführt mit Seite', '3', 't/1/'],
    ['zusammengeführt ohne Seite', '4', '#/datenbank?t=5'],
    ['umgezogener Cartoon', 'alter-name-900001', 't/1/'],
    ['früher veröffentlichte Schreibweise', 'al-er-name-900001', 't/1/'],
    ['Cartoon mit Termin', '-900009', 't/mit-termin-900009/'],
    ['doppelter Cartoon', `zweitname${WEICHT}`, `t/zweitname${BLEIBT}/`],
    ['bleibender Cartoon unter seinem früheren Namen', 'first-alt', `t/zweitname${BLEIBT}/`],
  ]) pruefe(`${name}: /t/${von}/ → ${soll}`, ziel(von!) === soll, ziel(von!))
  for (const [name, seite, text] of [
    ['Anime aus seiner Gruppe', '1', 'Handlung des Anime.'],
    ['Cartoon aus seiner Gruppe', 'mit-termin-900009', 'Handlung aus der Cartoon-Gruppe.'],
    ['Cartoon, dessen Text noch am Titel steht', 'alt-900010', 'Handlung am Titel.'],
  ]) pruefe(`Titelseite mit Handlung: ${name}`, readFileSync(join(kulisse, 'dist/t', seite!, 'index.html'), 'utf8').includes(`>${text}</p>`))
  /* Ohne Umzugsdateien, Rohdaten und meta.json (ein frischer Bestand) baut die Seite trotzdem. */
  for (const [name, fehlend] of [
    ['Rohdaten, frühere Adressen und meta.json', ['data/cartoons.json', 'data/cartoon-alte-adressen.json', 'public/data/meta.json']],
    ['Umzugsliste', ['data/cartoon-umzug.json']],
  ] as const) {
    for (const weg of fehlend) rmSync(join(kulisse, weg))
    schreibe('dist/index.html', '<html><head><!-- social:start --><!-- social:end --></head><body><div id="root"></div></body></html>')
    const ohne = bauen()
    pruefe(`ohne ${name}: Seitenbau läuft durch`, ohne.status === 0 && ohne.stdout.includes('Weiterleitungen:'), ohne.stderr.slice(-600))
  }
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Seitenbau: alte Adressen leiten weiter.')
process.exit(verletzt ? 1 : 0)
