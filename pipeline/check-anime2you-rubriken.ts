/**
 * Rubriken der Anime2You-Seite (`rubrikenAusHtml` in `lib/anime2you-artikel.ts`): Formen des JSON-LD von anime2you.de und Umgehungen,
 * dazu `anime2you-extraktion.ts --auswahl` als eigener Prozess (Attrappe `tools/anime2you-auswahl-mock.mjs`: Feed mit einem Artikel, Rubrik als Objekt).
 * Soll-Werte stehen fest im Test, nie aus dem geprüften Modul.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { rubrikenAusHtml } from './lib/anime2you-artikel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')

/* Rubriken aus dem JSON-LD (Formen von anime2you.de und Umgehungen). */
const seite = (...bloecke: string[]): string => `<html><head>${bloecke.map((b) => `<script type="application/ld+json" class="x">${b}</script>`).join('\n')}</head></html>`
const graph = (sektion: string): string => `{"@context":"https:\\/\\/schema.org","@graph":[{"@type":"WebPage"},{"@type":"Article","headline":"H","articleSection":${sektion}}]}`
pruefe('Rubrik: Liste im @graph', rubrikenAusHtml(seite(graph('["Crunchyroll"]'))).join('|') === 'Crunchyroll')
pruefe('Rubrik: zwei Einträge', rubrikenAusHtml(seite(graph('["ADN","Crunchyroll"]'))).join('|') === 'ADN|Crunchyroll')
pruefe('Rubrik: Objekt statt Liste ({"1":"Netflix"}, Artikel 1062641)', rubrikenAusHtml(seite(graph('{"1":"Netflix"}'))).join('|') === 'Netflix')
pruefe('Rubrik: Zeichenkette', rubrikenAusHtml(seite(graph('"Disney+"'))).join('|') === 'Disney+')
pruefe('Rubrik: Entität aufgelöst', rubrikenAusHtml(seite(graph('["DVD &amp; Blu-ray"]'))).join('|') === 'DVD & Blu-ray')
pruefe('Rubrik: Artikel ohne articleSection', rubrikenAusHtml(seite('{"@graph":[{"@type":"Article"}]}')).length === 0)
pruefe('Rubrik: kein Artikelknoten', rubrikenAusHtml(seite('{"@graph":[{"@type":"WebPage","articleSection":["Netflix"]}]}')).length === 0)
pruefe('Rubrik: Artikel ohne @graph', rubrikenAusHtml(seite('{"@type":"Article","articleSection":["Netflix"]}')).join('|') === 'Netflix')
pruefe('Rubrik: NewsArticle', rubrikenAusHtml(seite('{"@type":"NewsArticle","articleSection":["Netflix"]}')).join('|') === 'Netflix')
pruefe('Rubrik: kaputter Block, dahinter ein guter', rubrikenAusHtml(seite('{ kaputt', graph('["Netflix"]'))).join('|') === 'Netflix')
pruefe('Rubrik: kein JSON-LD', rubrikenAusHtml('<html></html>').length === 0)
pruefe('Rubrik: nur Zeichenketten und ohne Leerraum', rubrikenAusHtml(seite(graph('[" Netflix ", 3, null, ""]'))).join('|') === 'Netflix')

/* `--auswahl` legt die Rubriken der Seite in `auswahl.json` (Attrappe: Feed mit einem Artikel, Rubrik als Objekt {"1":"Crunchyroll"}). */
const tmp = mkdtempSync(join(tmpdir(), 'a2y-rubriken-'))
try {
  const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
  const akA = join(tmp, 'wurzel-auswahl')
  mkdirSync(akA, { recursive: true })
  const mock = pathToFileURL(join(wurzel, 'tools/anime2you-auswahl-mock.mjs')).href
  const r = spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline', 'anime2you-extraktion.ts'), '--auswahl', '--verzeichnis', join(tmp, 'a2y-auswahl')], {
    cwd: akA,
    env: { ...process.env, AK_ROOT: akA, LAUF_TOKEN: '', GITHUB_OUTPUT: '', GITHUB_STEP_SUMMARY: '', NODE_OPTIONS: `--import ${mock}` },
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
  })
  const auswahlDatei = join(tmp, 'a2y-auswahl', 'auswahl.json')
  const gewaehlt = existsSync(auswahlDatei) ? (JSON.parse(readFileSync(auswahlDatei, 'utf8')) as { kandidaten: { id: string; rubriken?: string[] }[] }).kandidaten : []
  pruefe('--auswahl: Exit 0, ein Artikel mit der Rubrik der Seite', r.status === 0 && gewaehlt.length === 1 && gewaehlt[0]!.id === '1063615' && gewaehlt[0]!.rubriken?.join() === 'Crunchyroll', `${r.stdout}${r.stderr}`.slice(-400))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

if (fehler) {
  console.error(`✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log('✓ Anime2You-Rubriken: 12 Formen des JSON-LD, --auswahl als Prozess (Rubrik der Seite in auswahl.json)')
