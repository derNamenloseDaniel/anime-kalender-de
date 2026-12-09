/**
 * Test der Schuldsuche für die Ratsche shared-ungetestet (08.12.2026, Fahrt-PR 6293): Die Meldung „Zähler „libGesamt“ steht bei 140 statt höchstens 139“
 * war für tools/zug.mjs unbekannt, die Suche fand keinen eindeutigen PR und setzte zug-halt. Jetzt nennt das Log die neuen Einträge gegenüber main
 * (NEU_ZEILE, tools/shared-ungetestet.mjs) und die Schuldsuche ordnet das Modul dem Zug-PR zu, der es ändert. Teil 2 prüft die Erzeugerseite im Wegwerf-Repo.
 * Aufruf: node tools/zug-ratsche-liste.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { NEU_ZEILE } from './ratsche-main.mjs'
import { meldeNeueGegenMain, messeAlle, neueUngetestete } from './shared-ungetestet.mjs'
import { basisGrenzen, neueUngetestetModule, ratschenMeldung, ratschenPr, schuldsuche } from './zug.mjs'

// ── Teil 1: Schuldsuche (reine Funktionen) ──
const ZEILE = 'Zähler „libGesamt“ steht bei 140 statt höchstens 139'
const LOG = [
  `2026-12-08T04:18:01.1Z check:logic: pipeline/lib/: ${ZEILE}: Test für die neue oder berührte Funktion schreiben (Name im Code eines Tests, nicht im Kommentar).`,
  `2026-12-08T04:18:01.2Z ${NEU_ZEILE} pipeline/lib/maengel-wertung.ts wertungAusnahme`,
].join('\n')
const PRS = [
  { nr: 6288, dateien: ['pipeline/lib/adn-abzug.ts', 'pipeline/check-adn-abzug.ts'] },
  { nr: 6283, dateien: ['pipeline/lib/maengel-wertung.ts', 'pipeline/check-maengel.ts'] },
]
const job = (meldung) => ({ jobs: [{ name: 'Kette – Logik 1', meldung }] })
const BASIS = { 'shared-ungetestet:libGesamt': 281 } // Zug-Datei vor der Senkung auf main
const suche = (meldung, extra = {}) => schuldsuche({ zugPrs: PRS, fehlschlag: job(meldung), mainAllein: 'gruen', grenzeBasis: BASIS, ...extra })

assert.deepEqual(ratschenMeldung(ZEILE), { name: 'shared-ungetestet', wert: 140, grenze: 139, schluessel: 'shared-ungetestet:libGesamt', module: [] }, 'die Logzeile allein ist eine Ratsche')
assert.deepEqual(ratschenMeldung(LOG).module, ['pipeline/lib/maengel-wertung.ts'])
assert.deepEqual(neueUngetestetModule(`${LOG}\n${NEU_ZEILE} pipeline/lib/maengel-wertung.ts zweite\n${NEU_ZEILE} keine (der Stand von main selbst liegt über der Grenze)`), ['pipeline/lib/maengel-wertung.ts'], 'eindeutig, „keine“ ist kein Modul')
assert.deepEqual(ratschenPr(PRS, ['pipeline/lib/maengel-wertung.ts']), [6283])
assert.deepEqual(ratschenPr(PRS, []), [], 'ohne Module keine Zuordnung')
console.log('  ✓ Meldung und Zuordnung')

assert.deepEqual(suche(LOG), { art: 'pr', nr: 6283, wie: 'ratsche-liste', ratsche: 'shared-ungetestet', job: 'Kette – Logik 1' }, 'genau der PR, der das Modul ändert')
assert.equal(suche(ZEILE).art, 'ratsche', 'ohne NEU_ZEILE wie bisher: Senkung auf main, kein Revert')
assert.equal(suche(LOG, { zugPrs: [...PRS, { nr: 6290, dateien: ['pipeline/lib/maengel-wertung.ts'] }] }).art, 'ratsche', 'zwei PRs ändern das Modul: keine Zuordnung')
assert.equal(suche(LOG, { ausgeschlossen: [6283] }).nr, undefined, 'schon vergeblich zurückgenommen: nicht noch einmal')
assert.equal(suche(LOG, { mainAllein: 'rot' }).art, 'main', 'main allein rot geht vor')
assert.equal(suche(LOG.replace('140 statt höchstens 139', '139 statt höchstens 139')).art, 'halbieren', 'nicht gerissen: keine Zuordnung über die Ratsche')
console.log('  ✓ schuldsuche nennt #6283')

const DATEIEN = { 'tools/shared-ungetestet-grenzen.json': '{ "gesamt": 2, "unberuehrt": 0, "libGesamt": 281, "libUnberuehrt": 16 }' }
assert.deepEqual(basisGrenzen((d) => DATEIEN[d] ?? null), { 'shared-ungetestet:gesamt': 2, 'shared-ungetestet:unberuehrt': 0, 'shared-ungetestet:libGesamt': 281, 'shared-ungetestet:libUnberuehrt': 16 })
console.log('  ✓ basisGrenzen liest shared-ungetestet')

// ── Teil 2: Erzeuger der NEU_ZEILE (Liste im Stand gegenüber origin/main) ──
assert.deepEqual(neueUngetestete([{ modul: 'a.ts', name: 'x' }, { modul: 'a.ts', name: 'y' }], [{ modul: 'a.ts', name: 'x' }]), [{ modul: 'a.ts', name: 'y' }])
const wurzel = mkdtempSync(join(tmpdir(), 'zug-ratsche-liste-'))
const git = (...a) => {
  const r = spawnSync('git', ['-C', wurzel, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000, windowsHide: true })
  if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`)
}
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
try {
  git('init', '-q', '-b', 'main')
  schreibe('shared/s.ts', 'export function s() { return 1 }\nexport function alt() { return 0 }\n')
  schreibe('pipeline/check-s.ts', "import { s } from '../shared/s.ts'\ns()\n")
  schreibe('pipeline/lib/maengel-wertung.ts', 'export function wertung() { return 1 }\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'basis')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  schreibe('pipeline/lib/maengel-wertung.ts', 'export function wertung() { return 1 }\nexport function wertungAusnahme() { return 2 }\n')
  const dateien = new Map([
    ['shared/s.ts', 'export function s() { return 1 }\nexport function alt() { return 0 }\n'],
    ['pipeline/check-s.ts', "import { s } from '../shared/s.ts'\ns()\n"],
    ['pipeline/lib/maengel-wertung.ts', 'export function wertung() { return 1 }\nexport function wertungAusnahme() { return 2 }\n'],
  ])
  const zeilen = []
  meldeNeueGegenMain(wurzel, messeAlle(dateien), (z) => zeilen.push(z))
  // `alt` und `wertung` waren auf main schon ungetestet: keine Zeile; nur der neue Export erscheint.
  assert.deepEqual(zeilen, [`${NEU_ZEILE} pipeline/lib/maengel-wertung.ts wertungAusnahme`], zeilen.join('\n'))
  assert.deepEqual(neueUngetestetModule(zeilen.join('\n')), ['pipeline/lib/maengel-wertung.ts'])
  git('update-ref', '-d', 'refs/remotes/origin/main')
  const warnung = []
  meldeNeueGegenMain(wurzel, messeAlle(dateien), (z) => warnung.push(z))
  assert.match(warnung.join('\n'), /WARNUNG shared-ungetestet: neue Einträge gegenüber main nicht ermittelt/, 'ohne main: sichtbare Warnung statt stiller Lücke')
  console.log('  ✓ NEU_ZEILE aus dem Stand gegenüber origin/main')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('zug-ratsche-liste.test: ok')
