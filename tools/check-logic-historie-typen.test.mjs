/**
 * Test für `tools/check-logic-historie.d.mts`: Die Typdatei muss genau die Ausfuhren von `check-logic-historie.mjs` beschreiben
 * (gleiche Namen, gleiche Parameterzahl) und die Rückgabeform, die sie verspricht, muss die Laufzeit liefern.
 * Die Typdatei hat keine Laufzeit, sie wird nur von `tsc` gelesen; ohne diesen Test fiele ein Auseinanderlaufen erst in einem Aufrufer auf.
 * Wegwerf-Repos unter tmpdir; kein Netz (ein fehlendes `origin` scheitert lokal).
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as historie from './check-logic-historie.mjs'

const ordnerTools = dirname(fileURLToPath(import.meta.url))

/** Ausfuhren der Typdatei: Map Name → { parameter, rueckgabe } (Text des Rückgabetyps ohne Leerraum am Rand). */
function ausfuhren(text) {
  const karte = new Map()
  for (const m of text.matchAll(/^export function (\w+)\(([^)]*)\):\s*(.+?)\s*$/gm)) {
    const parameter = m[2].split(',').map((p) => p.trim()).filter(Boolean)
    karte.set(m[1], { parameter, rueckgabe: m[3] })
  }
  return karte
}

/** Feldnamen eines Objekttyps `{ a: string | null; b: … }`; kein Objekttyp: null. */
function felder(typ) {
  const m = /^\{\s*(.+?)\s*\}$/.exec(typ)
  return m ? m[1].split(';').map((f) => f.split(':')[0].trim()).filter(Boolean) : null
}

const typ = ausfuhren(readFileSync(join(ordnerTools, 'check-logic-historie.d.mts'), 'utf8'))

// 1. Kleine Fälle für die Lesehilfen (feste Werte, nicht aus der Typdatei).
assert.deepEqual([...ausfuhren('export function a(x: string): number\nexport function b(): void\n')], [['a', { parameter: ['x: string'], rueckgabe: 'number' }], ['b', { parameter: [], rueckgabe: 'void' }]])
assert.deepEqual(felder('{ warnung: string | null; zeile: string | null }'), ['warnung', 'zeile'])
assert.equal(felder('string | null'), null)

// 2. Namen und Parameterzahl stimmen mit der Laufzeit überein.
assert.deepEqual([...typ.keys()].sort(), ['historieErgebnis', 'holeHistorie'], 'die Typdatei beschreibt genau die zwei Ausfuhren')
assert.deepEqual(Object.keys(historie).sort(), [...typ.keys()].sort(), 'jede Ausfuhr der Laufzeit hat einen Typ und umgekehrt')
for (const [name, t] of typ) assert.equal(historie[name].length, t.parameter.length, `${name}: Parameterzahl wie in der Typdatei`)
assert.deepEqual(felder(typ.get('historieErgebnis').rueckgabe), ['warnung', 'zeile'], 'historieErgebnis verspricht warnung und zeile')
assert.equal(typ.get('holeHistorie').rueckgabe, 'string | null', 'holeHistorie verspricht Text oder null')

// 3. Die Rückgabeform stimmt zur Laufzeit: genau eines von warnung/zeile ist gesetzt.
const wurzel = mkdtempSync(join(tmpdir(), 'historie-typen-'))
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 })
try {
  git(wurzel, 'init', '-q')
  writeFileSync(join(wurzel, 'x.txt'), 'eins\n')
  git(wurzel, 'add', 'x.txt')
  git(wurzel, 'commit', '-q', '-m', 'a')

  const voll = historie.historieErgebnis(wurzel)
  assert.deepEqual(Object.keys(voll).sort(), felder(typ.get('historieErgebnis').rueckgabe).sort(), 'Laufzeit liefert genau die versprochenen Felder')
  assert.deepEqual(voll, { warnung: null, zeile: 'Historie vorhanden (Checkout nicht flach)' }, 'nicht flach: Zeile, keine Warnung')
  assert.equal(historie.holeHistorie(wurzel), null, 'nicht flach: holeHistorie gibt null')

  writeFileSync(join(wurzel, '.git', 'shallow'), `${git(wurzel, 'rev-parse', 'HEAD').trim()}\n`)
  const flach = historie.historieErgebnis(wurzel)
  assert.equal(flach.zeile, null, 'flach ohne erreichbares origin: keine Zeile')
  assert.match(flach.warnung, /^Historie nicht geholt \(.+\)$/s, 'flach ohne erreichbares origin: Warntext mit Grund')
  assert.equal(historie.holeHistorie(wurzel), flach.warnung, 'holeHistorie gibt den Warntext')

  // Mit erreichbarem origin (zweites Wegwerf-Repo als Ablage) gelingt das Nachholen: Zeile, keine Warnung.
  const ablage = join(wurzel, 'ablage.git')
  git(wurzel, 'clone', '-q', '--bare', '.', ablage)
  git(wurzel, 'config', 'remote.origin.url', ablage) // der gescheiterte Abruf oben hat schon einen Eintrag origin ohne Adresse hinterlassen
  const geholt = historie.historieErgebnis(wurzel)
  assert.deepEqual(geholt, { warnung: null, zeile: 'Historie geholt (flach → vollständig)' }, 'flach mit origin: Historie geholt')
  assert.equal(historie.holeHistorie(wurzel), null, 'flach mit origin: holeHistorie gibt null')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('check-logic-historie-typen.test: ok (Namen, Parameterzahl, Rückgabeform von check-logic-historie.d.mts)')
