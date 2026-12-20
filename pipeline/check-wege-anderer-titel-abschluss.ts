/**
 * Verdrahtung von `entferneWegeAndererTitel` (11-3-4) im Abschluss `schliesseWegeAb` (11-wege-abschluss), gegen einen Wegwerf-Ordner (`AK_ROOT`).
 * Black Clover Staffel 2 (19.12.2026): Netflix (Seite trägt laut Folgenbereich nur Staffel 1) und Pluto TV (Pfad nennt Staffel 1) fallen weg,
 * der Rest bleibt. Fällt der Aufruf im Abschluss weg, bleiben beide stehen: dann wird dieser Test rot.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'wege-anderer-titel-'))
process.env.AK_ROOT = wurzel
const { suchadressenInTemp } = await import('./lib/suchadressen-temp.ts')
suchadressenInTemp()

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NETFLIX = 'https://www.netflix.com/title/80238012'
const PLUTO = 'http://pluto.tv/on-demand/series/black-clover/season/1/episode/x-2017-1-1'
const RTL = 'https://plus.rtl.de/video-tv/serien/black-clover-1'
const basis = { format: 'TV', franchiseId: 900700, keywords: [], genres: [] }
const staffel1 = {
  ...basis,
  id: 900701,
  titleDe: 'Black Clover',
  streams: [{ platform: 'netflix', url: NETFLIX, dub: true, zugang: 'abo', dubBeleg: 'hand@2026-08-31', dubRanges: [{ from: 1, to: 155, dub: true }] }],
  watchLinks: [],
}
const staffel2 = {
  ...basis,
  id: 900702,
  titleDe: 'Black Clover: Staffel 2',
  streams: [],
  watchLinks: [
    { name: 'Netflix', url: NETFLIX, kind: 'stream', zugang: 'abo' },
    { name: 'Pluto TV', url: PLUTO, kind: 'stream', zugang: 'kostenlos' },
    { name: 'RTL+', url: RTL, kind: 'stream', zugang: 'abo' },
  ],
}

try {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  schliesseWegeAb({
    titles: new Map([staffel1, staffel2].map((x) => [x.id, x as never])),
    anisearch: {},
    releases: [],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
  const namen = (t: { watchLinks: { name: string }[] }) => t.watchLinks.map((w) => w.name)
  console.log('\nBau (schliesseWegeAb):')
  pruefe('Staffel 2: Netflix und Pluto TV (Staffel 1) sind aus dem Abschluss heraus entfernt', !namen(staffel2).includes('Netflix') && !namen(staffel2).includes('Pluto TV'), namen(staffel2))
  pruefe('Staffel 2: ein Weg ohne Hinweis auf eine andere Staffel bleibt', namen(staffel2).includes('RTL+'), namen(staffel2))
  pruefe('Staffel 1 behält ihren Netflix-Verweis', staffel1.streams.length === 1)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`\nWege anderer Titel im Abschluss: ${gesamt - verletzt} von ${gesamt} Fälle grün`)
if (verletzt) process.exit(1)
