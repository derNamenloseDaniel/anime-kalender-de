/** Gegenprobe zu `tools/check-logic-vollstaendig.mjs`: Aufruf `node tools/check-logic-vollstaendig.test.mjs`. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { npxOhneShell, pruefeVollstaendig, unverdrahtet } from './check-logic-vollstaendig.mjs'

const basis = { dateien: [], listen: new Set(['pipeline/check-a.ts']), skripte: 'tsx pipeline/check-b.ts && node tools/c.test.ts', ausnahmen: [] }
const pruefe = (name, eingabe, erwartet) => {
  const fehler = unverdrahtet({ ...basis, ...eingabe })
  assert.equal(fehler.length, erwartet, `${name}: ${fehler.join(' | ')}`)
  console.log(`  ✓ ${name}`)
}

pruefe('Datei in der Liste', { dateien: ['pipeline/check-a.ts'] }, 0)
pruefe('Datei in einem package.json-Skript', { dateien: ['pipeline/check-b.ts', 'tools/c.test.ts'] }, 0)
pruefe('tools/*.test.mjs läuft über tests-alle', { dateien: ['tools/x.test.mjs'] }, 0)
pruefe('pipeline/*.test.mjs hat kein tests-alle', { dateien: ['pipeline/x.test.mjs'] }, 1)
pruefe('tools/*.test.mjs in der Liste läuft doppelt', { dateien: ['tools/x.test.mjs'], listen: new Set(['tools/x.test.mjs']) }, 1)
pruefe('Name nur als Präfix im Skript trifft nicht', { dateien: ['pipeline/check-b.ts.bak'], skripte: 'tsx pipeline/check-b.ts.bak2' }, 1)
pruefe('Präfix eines längeren Namens trifft nicht', { dateien: ['pipeline/check-b.ts'], skripte: 'tsx pipeline/check-b.tsx' }, 1)
pruefe('Unverdrahtete Datei ist rot', { dateien: ['pipeline/check-z.ts'] }, 1)
pruefe('Ausnahme deckt die Datei', { dateien: ['pipeline/check-z.ts'], ausnahmen: ['pipeline/check-z.ts'] }, 0)
pruefe('Ausnahme ohne Datei ist rot', { dateien: [], ausnahmen: ['pipeline/check-z.ts'] }, 1)
pruefe('überflüssige Ausnahme ist rot', { dateien: ['pipeline/check-a.ts'], ausnahmen: ['pipeline/check-a.ts'] }, 1)

/* Wächter npx/npm ohne Shell. Die Fälle sind zusammengesetzt, damit der Wächter diese Datei nicht selbst trifft. */
const rufe = (fn, befehl, rest) => `${fn}(${befehl}${rest})`
const NPX = "'np" + "x'"
const NPM = '"np' + 'm"'
const fund = (name, text, erwartet) => {
  assert.equal(npxOhneShell(text).length, erwartet, name)
  console.log(`  ✓ ${name}`)
}
fund('spawnSync npx ohne Shell ist rot', rufe('spawnSync', NPX, ", ['vite'], { cwd: x })"), 1)
fund('execFileSync npx ist rot', rufe('execFileSync', NPX, ", ['tsx', 'a.ts'], { encoding: 'utf8' })"), 1)
fund('spawn npm ist rot', rufe('spawn', NPM, ", ['ci'])"), 1)
fund('Aufruf über mehrere Zeilen ist rot', `${'spawnSync('}\n  ${NPX},\n  ['vite'],\n  { cwd: x },\n)`, 1)
fund('shell: true ist grün', rufe('spawnSync', NPX, ", ['vite'], { shell: true })"), 0)
fund('shell nach Plattform ist grün', rufe('spawnSync', NPM, ", ['ci'], { shell: process.platform === 'win32' })"), 0)
fund('shell: false ist rot', rufe('spawnSync', NPX, ", ['vite'], { shell: false })"), 1)
fund('shell eines späteren Aufrufs zählt nicht', `${rufe('spawnSync', NPX, ", ['a'])")}\n${rufe('spawnSync', 'x', ", [], { shell: true })")}`, 1)
fund('process.execPath ist grün', 'spawnSync(process.execPath, [cli, "vite"], { cwd: x })', 0)
fund('Beispiel im Kommentar zählt nicht', ` * ${rufe('spawnSync', NPX, ', …)')}`, 0)

/* Einhängung: ein Verstoß in jedem Bereich macht `pruefeVollstaendig` rot; eine Wegwerf-Wurzel ohne Prüfdateien hat sonst nichts zu melden. */
const kulisse = mkdtempSync(join(tmpdir(), 'ohne-shell-'))
try {
  writeFileSync(join(kulisse, 'package.json'), '{"scripts":{}}')
  for (const bereich of ['pipeline', 'tools', 'shared/unter']) mkdirSync(join(kulisse, bereich), { recursive: true })
  writeFileSync(join(kulisse, 'tools/check-logic-liste.txt'), '')
  assert.deepEqual(pruefeVollstaendig(kulisse), [], 'saubere Wurzel')
  for (const bereich of ['pipeline', 'tools', 'shared/unter']) {
    writeFileSync(join(kulisse, bereich, 'start.mjs'), `${rufe('execFileSync', NPX, ", ['tsx'])")}\n`)
    const fehler = pruefeVollstaendig(kulisse)
    assert.equal(fehler.length, 1, `${bereich}: ${fehler.join(' | ')}`)
    assert.match(fehler[0], new RegExp(`^${bereich}/start\\.mjs:1: npx ohne Shell`))
    rmSync(join(kulisse, bereich, 'start.mjs'))
    console.log(`  ✓ Verstoß in ${bereich}/ macht pruefeVollstaendig rot`)
  }
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

const echt = pruefeVollstaendig(fileURLToPath(new URL('..', import.meta.url)))
assert.deepEqual(echt, [], `Repo: ${echt.join(' | ')}`)
console.log('  ✓ Repo ist vollständig verdrahtet')
console.log('check-logic-vollstaendig.test: grün')
