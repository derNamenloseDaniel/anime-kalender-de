/**
 * Stumme Prüfungen im Kettenlog-Auszug (N-214, Anlass N-207 / PR 6590): `check:logic` und `check:bestand` setzen hinter jede grüne Prüfung,
 * die keine Zeile druckt, die `tools/pr-kettenlog.mjs` in `kettenlog.txt` übernimmt, eine Zeile `<datei>: ok …`.
 * Prozesstest mit einer Wegwerf-Liste (zwei stumme, zwei laute, zwei rote Prüfungen) und der echten Auszugsfunktion `ergebniszeilen`.
 * Aufruf: node tools/ergebnis-muster.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { ERGEBNIS_MUSTER, hatErgebniszeile } from './ergebnis-muster.mjs'
import { bereinige, ergebniszeilen } from './pr-kettenlog.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const posix = (p) => p.replace(/\\/g, '/')

// Teil 1: die reine Entscheidung.
const teile = (...t) => t.map((d, i) => [(i % 2) + 1, d])
assert.equal(hatErgebniszeile(teile('  ✓ a\n', '  ✓ b\n')), false, 'nur Haken zählen nicht')
assert.equal(hatErgebniszeile(teile('x\n', 'ok\n')), false, '„ok“ ohne Doppelpunkt zählt nicht')
assert.equal(hatErgebniszeile([]), false, 'keine Ausgabe zählt nicht')
assert.equal(hatErgebniszeile(teile('a: ok\n')), true, '„: ok“ zählt')
assert.equal(hatErgebniszeile(teile('3 von 4')), true, '„N von M“ zählt, auch ohne Zeilenende')
assert.equal(hatErgebniszeile(teile('3 v', 'on 4\n')), true, 'eine Zeile, die der Kanalpuffer mitten im Wort teilt, wird zusammengesetzt')
assert.equal(hatErgebniszeile(teile('\u001b[31m✖ rot\u001b[0m\n')), true, 'Farbcode vor ✖ wird wie in bereinige entfernt')
assert.equal(hatErgebniszeile(teile('x\n✖ rot nur in Zeile 2\n')), true, '✖ gilt am Anfang jeder Zeile, nicht nur der ersten')
assert.equal(hatErgebniszeile(teile('a\r\n', '  ✓ b\n', 'c: ok\n')), true, 'eine passende Zeile unter nicht passenden genügt')
assert.ok(ERGEBNIS_MUSTER.test('a: grün'), 'Muster kennt „: grün“')

// Teil 1b: ohne `stummZeile` (tests-alle) bleibt die Ausgabe des Pools unverändert.
{
  const kind = `import { laufePool } from ${JSON.stringify(new URL('./arbeiterpool.mjs', import.meta.url).href)}
await laufePool([{ befehl: process.execPath, args: ['-e', 'console.log("  ✓ stumm")'], env: process.env }], { alle: true, meldung: () => console.log('KOPF') })`
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', kind], { encoding: 'utf8', timeout: 60_000 })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, 'KOPF\n  ✓ stumm\n', 'ohne stummZeile keine zusätzliche Zeile')
}

// Teil 2: Prozess. Die Wegwerf-Prüfungen liegen im Wegwerf-Ordner; die Auszugsfunktion bewertet die echte Ausgabe.
const ordner = mkdtempSync(join(tmpdir(), 'stumm-'))
try {
  const rolle = {
    's1-stumm': 'console.log("  ✓ nur ein Haken")\n',
    's2-stumm': '',
    'l1-laut': 'console.log("5 von 5 Fällen")\n',
    'l2-laut': 'console.error("Wächter: ok")\n',
    'r1-rot': 'console.log("  ✓ Haken")\nprocess.exit(3)\n',
    'r2-rot': 'console.error("kaputt")\nprocess.exit(1)\n',
  }
  const pfade = Object.keys(rolle).map((n) => posix(join(ordner, `${n}.mjs`)))
  Object.values(rolle).forEach((code, i) => writeFileSync(pfade[i], code))
  const liste = join(ordner, 'liste.txt')
  writeFileSync(liste, `${pfade.join('\n')}\n`)
  const env = { ...process.env, CI: 'true' }
  const r = spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), liste, 'wegwerf'], { cwd: WURZEL, encoding: 'utf8', env, timeout: 120_000 })
  assert.equal(r.status, 1, `zwei rote Prüfungen: Lauf rot, Ausgabe: ${r.stdout}${r.stderr}`)
  const marken = r.stdout.split('\n').filter((z) => /: ok \(/.test(z))
  assert.deepEqual(
    marken.map((z) => z.replace(/ \(.*$/, '')),
    [`[wegwerf 1/6] ${pfade[0]}: ok`, `[wegwerf 2/6] ${pfade[1]}: ok`],
    'genau die zwei stummen grünen Prüfungen tragen die Marke, mit Zähler und Pfad',
  )
  // Der Auszug übernimmt die Marken: je stummer Prüfung eine Zeile, vorher keine.
  const log = `${r.stdout}\n${r.stderr}`
  const auszug = ergebniszeilen(bereinige(log))
  for (const p of pfade.slice(0, 2)) assert.ok(auszug.some((z) => z.includes(`${p}: ok`)), `Auszug enthält eine Zeile zu ${p}`)
  const ohneMarken = bereinige(log).filter((z) => !/: ok \(/.test(z))
  for (const p of pfade.slice(0, 2)) assert.ok(!ergebniszeilen(ohneMarken).some((z) => z.includes(p)), `ohne Marke hätte der Auszug keine Zeile zu ${p}`)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('ergebnis-muster: 2 von 2 Teilen grün')
