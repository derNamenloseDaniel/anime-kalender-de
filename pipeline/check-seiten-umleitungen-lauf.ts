/**
 * Zusicherung: Der echte Seitenbau (`build-share-pages.ts`) schreibt die Weiterleitungen alter Adressen und ergänzt fehlende
 * Kalender (N59, 25.12.2026). Läuft als Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`) mit festen Daten, danach prüft der
 * Link-Wächter das entstandene `dist/`. Aufruf: `npx tsx pipeline/check-seiten-umleitungen-lauf.ts`
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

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
  schreibe('data/cartoon-umzug.json', [[-900001, 101]])
  schreibe('data/cartoons.json', { '-900001': { id: -900001, titleDe: 'Alter Name', genres: [], anbieterDe: [] } })
  schreibe('data/cartoon-alte-adressen.json', [[-900001, 'al-er-name-900001']])
  const titles = [titel(101, 'Eins'), titel(102, 'Zwei')]
  schreibe('public/data/titles.json', titles)
  schreibe('public/data/titles-core.json', titles)
  schreibe('public/data/cartoons.json', [titel(-900009, 'Cartoon mit Termin', { slug: 'mit-termin-900009', westlich: true })])
  schreibe('public/data/releases.json', [release])
  schreibe('public/data/meta.json', { belegtCount: 1, platforms: ['netflix', 'unbekannt'] })

  const bauen = () => spawnSync(process.execPath, [tsx, join(repo, 'pipeline/build-share-pages.ts')], { env: { ...process.env, AK_ROOT: kulisse, SITE_URL: 'https://anime-kalender.de/' }, cwd: kulisse, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  const lauf = bauen()
  pruefe('Seitenbau läuft durch', lauf.status === 0, lauf.stderr.slice(-600))
  pruefe('Schlusszeilen nennen Kalender und Weiterleitungen', lauf.stdout.includes('16 leere Plattform-Kalender ergänzt'), lauf.stdout)
  pruefe('Weiterleitungen: 4 zur Titelseite, 1 zum Panel', lauf.stdout.includes('Weiterleitungen: 4 zur Titelseite, 1 zum Panel'), lauf.stdout)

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
  ]) pruefe(`${name}: /t/${von}/ → ${soll}`, ziel(von!) === soll, ziel(von!))
  pruefe('angebotene Plattform hat ihre Datei', existsSync(join(kulisse, 'dist/data/feeds/platform-unbekannt.ics')))
  pruefe('jede bekannte Plattform hat ihre Datei', ['aniverse', 'netflix', 'wow'].every((p) => existsSync(join(kulisse, 'dist/data/feeds', `platform-${p}.ics`))))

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
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Seitenbau: alte Adressen leiten weiter, Kalender vollständig.')
process.exit(verletzt ? 1 : 0)
