/**
 * Test für `tools/jpend-bilanz.mjs` (Messskript: welche Titel verlieren durch „jpEnd nur bei FINISHED“ ihr jpEnd?).
 * Das Skript läuft als Kindprozess gegen einen Wegwerf-Cache unter tmpdir; die Soll-Zahlen sind von Hand aus der Fixture gezählt.
 * Kein Netz, kein `data/cache`, kein `public/data` des Repos (die Vorgabe-Adresse `public/data/titles.json` liegt in der Wegwerf-Wurzel).
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const skript = join(dirname(fileURLToPath(import.meta.url)), 'jpend-bilanz.mjs')
const lauf = (cwd, ...args) => execFileSync(process.execPath, [skript, ...args], { cwd, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] })

const wurzel = mkdtempSync(join(tmpdir(), 'jpend-bilanz-'))
try {
  const cache = join(wurzel, 'cache')
  mkdirSync(cache)
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  const d = (jahr, monat, tag) => ({ year: jahr, month: monat, day: tag })
  const schreibe = (pfad, inhalt, tag) => {
    writeFileSync(pfad, JSON.stringify(inhalt))
    utimesSync(pfad, new Date(`${tag}T12:00:00Z`), new Date(`${tag}T12:00:00Z`))
  }
  schreibe(join(cache, 'anilist-media.json'), {
    a: { id: 1, status: 'RELEASING', startDate: d(2026, 4, 5) },
    b: { id: 2, status: 'RELEASING', startDate: d(2026, 4, 5) },
    c: { id: 3, status: 'FINISHED', startDate: d(2026, 4, 5) },
    d: { id: 4, isAdult: true, status: 'RELEASING', startDate: d(2026, 4, 5) },
    e: { id: 5, startDate: d(2027, 1, 2) },
    f: { id: 6, status: 'RELEASING', startDate: d(2026, 1, 1), endDate: d(2026, 5, 6) },
  }, '2026-01-02')
  schreibe(join(cache, 'anilist-by-id.json'), {
    g: { id: 7, status: 'HIATUS', startDate: d(2026, 11, 12) },
    h: { id: 8, status: 'RELEASING', startDate: d(2026, 3, 7), endDate: { year: 2026 } },
    i: { id: 9, status: 'RELEASING' },
  }, '2026-01-03')
  const titel = [
    { id: 1, jpYear: 2026, jpEnd: '2026-04-05', titleEn: 'Eins', titleRomaji: 'Ichi' },
    { id: 2, jpYear: 2026, jpEnd: '2026-09-01', titleRomaji: 'Zwei' },
    { id: 3, jpYear: 2026, jpEnd: '2026-04-05', titleEn: 'Drei' },
    { id: 4, jpYear: 2026, jpEnd: '2026-04-05', titleEn: 'Vier' },
    { id: 6, jpYear: 2026, jpEnd: '2026-01-01', titleEn: 'Sechs' },
    { id: 7, jpYear: 2026, jpEnd: '2026-11-12', titleEn: 'Sieben' },
    { id: 8, jpYear: 2026, jpEnd: '2026-03-07', titleRomaji: 'Acht' },
    { id: 9, jpYear: 2026, titleEn: 'Neun' },
  ]
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titel))
  const sollKopf = [
    'Cache anilist-media.json: 2026-01-02',
    'Cache anilist-by-id.json: 2026-01-03',
    'Medien ohne endDate und nicht FINISHED: 6 {"RELEASING":4,"null":1,"HIATUS":1}',
    'davon in titles.json mit jpEnd = Starttag (verlieren jpEnd): 3',
    '  1 RELEASING jpYear=2026 jpEnd=2026-04-05 Eins',
    '  7 HIATUS jpYear=2026 jpEnd=2026-11-12 Sieben',
    '  8 RELEASING jpYear=2026 jpEnd=2026-03-07 Acht',
    'ohne endDate, nicht FINISHED, nicht in titles.json: 1',
    '',
  ].join('\n')

  // 1. Mit Cache-Ordner und der Vorgabe-Adresse (Liste als Array).
  assert.equal(lauf(wurzel, cache), sollKopf, 'Bilanz aus der Fixture')

  // 2. Mit eigener Adresse, Objektform { titles: [...] }.
  writeFileSync(join(wurzel, 'objekt.json'), JSON.stringify({ titles: titel }))
  assert.equal(lauf(wurzel, cache, join(wurzel, 'objekt.json')), sollKopf, 'Objektform { titles } gibt dieselbe Bilanz')

  // 3. Ohne Cache-Ordner: Aufrufhinweis, Exit 0 (execFileSync wirft bei Exit ≠ 0).
  assert.equal(lauf(wurzel), 'Aufruf: node tools/jpend-bilanz.mjs <cache-ordner> [titles.json]\n', 'ohne Ordner nur der Aufruf')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('jpend-bilanz.test: ok (Zählung, Starttag-Gleichheit, Formen der Titelliste, Aufrufhinweis)')
