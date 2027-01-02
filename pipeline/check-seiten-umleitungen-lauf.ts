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
  schreibe('data/kennungen.json', { titel: [[1, 101], [2, 102], [3, 103, 0, 1], [4, 104, 0, 5], [5, 105], [6, 106]] })
  /* Titel 106 → 6 steht in Quarantäne (meta.json, AniList-Kennung): keine Seite, kein Panel. */
  schreibe('data/cartoon-umzug.json', [[-900001, 101], [WEICHT, BLEIBT], [-900050, 106]])
  const roh = (id: number, namen: object) => ({ [id]: { id, genres: [], anbieterDe: [], ...namen } })
  schreibe('data/cartoons.json', { ...roh(-900001, { titleDe: 'Alter Name' }), ...roh(-900050, { titleDe: 'In Quarantäne' }), ...roh(WEICHT, { titleDe: 'Zweitname', titleEn: 'Second' }), ...roh(BLEIBT, { titleEn: 'First' }) })
  schreibe('data/cartoon-alte-adressen.json', [[-900001, 'al-er-name-900001'], [BLEIBT, 'first-alt']])
  const titles = [titel(101, 'Eins'), titel(102, 'Zwei')]
  schreibe('public/data/titles.json', titles)
  schreibe('public/data/titles-core.json', titles)
  schreibe('public/data/cartoons.json', [titel(-900009, 'Cartoon mit Termin', { slug: 'mit-termin-900009', westlich: true }), titel(-900010, 'Cartoon Alt', { slug: 'alt-900010', westlich: true, synopsis: 'Handlung am Titel.' }), titel(BLEIBT, 'Zweitname', { slug: `zweitname${BLEIBT}`, westlich: true }), titel(-900041, 'Cartoon ohne Satz', { slug: 'ohne-900041', westlich: true })])
  /* 900009 % 32 = 9, 101 % 32 = 5 */
  schreibe('public/data/synopses/c9.json', { '-900009': { de: 'Langtext der Quelle zum Cartoon.', satz: 'Satz des Cartoons.' }, '-900041': { de: 'Langtext der Quelle ohne Satz.' } })
  schreibe('public/data/synopses/5.json', { 101: { de: 'Langtext der Quelle.', en: 'Langtext auf Englisch.', satz: 'Satz des Anime.' } })
  /* Titel 102 % 32 = 6: der Satz beschreibt nur die Reihe */
  schreibe('public/data/synopses/6.json', { 102: { de: 'Langtext der Reihe.', satz: 'Satz der Reihe.', satzReihe: true } })
  /* Verlassene Seiten: umbenannt, Anime jetzt ohne Synchro, Film ohne Seite; gelöscht (kein Ziel); eine Adresse, die heute wieder eine Seite ist, und eine, die schon weiterleitet. */
  schreibe('data/alte-seiten.json', [[-900010, 'frueher-900010'], [105, '5'], [-100900001, 'film-100900001'], [-900099, 'geloescht-900099'], [102, '2'], [-900001, 'dritter-name-900001'], [-900001, 'alter-name-900001']])
  schreibe('public/data/ohne-synchro-namen.json', [{ id: 105 }])
  schreibe('public/data/animationsfilme.json', [{ id: -100900001, slug: '', titleEn: 'Film', genres: [], streams: [] }])
  schreibe('public/data/releases.json', [release])
  schreibe('public/data/meta.json', { belegtCount: 1, platforms: ['netflix', 'unbekannt'], quarantaene: [{ titleId: 106, pruefung: 'x', grund: 'x', releases: [] }] })

  const bauen = () => spawnSync(process.execPath, [tsx, join(repo, 'pipeline/build-share-pages.ts')], { env: { ...process.env, AK_ROOT: kulisse, SITE_URL: 'https://anime-kalender.de/' }, cwd: kulisse, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  const lauf = bauen()
  pruefe('Seitenbau läuft durch', lauf.status === 0, lauf.stderr.slice(-600))
  pruefe('Weiterleitungen: 6 zur Titelseite, 2 zum Panel', lauf.stdout.includes('Weiterleitungen: 6 zur Titelseite, 2 zum Panel'), lauf.stdout)
  pruefe('Verlassene Seiten: 2 zur heutigen Seite, 2 zum Panel', lauf.stdout.includes('Verlassene Titelseiten: 2 zur heutigen Seite, 2 zum Panel'), lauf.stdout)

  const ziel = (von: string): string => {
    const pfad = join(kulisse, 'dist/t', von, 'index.html')
    return existsSync(pfad) ? (/content="0; url=https:\/\/anime-kalender\.de\/([^"]*)"/.exec(readFileSync(pfad, 'utf8'))?.[1] ?? 'keine Weiterleitung') : 'fehlt'
  }
  for (const [name, von, soll] of [
    ['zusammengeführt mit Seite', '3', 't/1/'],
    ['zusammengeführt ohne Seite', '4', '#/datenbank?t=5'],
    ['umgezogener Cartoon', 'alter-name-900001', 't/1/'],
    ['früher veröffentlichte Schreibweise', 'al-er-name-900001', 't/1/'],
    ['umgezogener Cartoon, Anime in Quarantäne', 'in-quarantaene-900050', '#/datenbank'],
    ['Cartoon mit Termin', '-900009', 't/mit-termin-900009/'],
    ['doppelter Cartoon', `zweitname${WEICHT}`, `t/zweitname${BLEIBT}/`],
    ['bleibender Cartoon unter seinem früheren Namen', 'first-alt', `t/zweitname${BLEIBT}/`],
    ['verlassen: umbenannt', 'frueher-900010', 't/alt-900010/'],
    ['verlassen: Anime jetzt ohne Synchro', '5', '#/datenbank?t=5'],
    ['verlassen: Film ohne Seite', 'film-100900001', '#/datenbank?t=-100900001'],
    ['verlassen: umgezogener Cartoon', 'dritter-name-900001', 't/1/'],
    ['verlassen: bei TMDB gelöscht', 'geloescht-900099', 'fehlt'],
    ['verlassen, heute wieder eine Seite', '2', 'keine Weiterleitung'],
  ]) pruefe(`${name}: /t/${von}/ → ${soll}`, ziel(von!) === soll, ziel(von!))
  const LANGTEXT = /Langtext|Handlung am Titel|Satz der Reihe/
  for (const [name, seite, satz] of [
    ['Anime aus seiner Gruppe', '1', 'Satz des Anime.'],
    ['Cartoon aus seiner Gruppe', 'mit-termin-900009', 'Satz des Cartoons.'],
    ['Titel, dessen Satz nur die Reihe beschreibt', '2', ''],
    ['Cartoon, dessen Text am Titel steht', 'alt-900010', ''],
    ['Cartoon ohne Satz', 'ohne-900041', ''],
  ]) {
    const html = readFileSync(join(kulisse, 'dist/t', seite!, 'index.html'), 'utf8')
    pruefe(`Titelseite, nur unser Satz: ${name}`, !LANGTEXT.test(html) && (satz ? html.includes(`>${satz}</p>`) : !/>Satz /.test(html)), LANGTEXT.exec(html)?.[0])
  }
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
