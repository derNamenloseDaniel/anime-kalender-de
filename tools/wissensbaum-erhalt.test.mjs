// Test für tools/wissensbaum-erhalt.mjs: Inventur (K-Spannen, Lehre-Datum, Pfade nur in Backticks), Vergleich je Art
// rot, Dateigrenze, Archiv-Fund grün, leere Vorher-Inventur rot, Aufruffehler 2; Prozessfälle mit Exit-Code im Wegwerf-Ordner.
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { inventur, vergleiche } from './wissensbaum-erhalt.mjs'

const WERKZEUG = join(import.meta.dirname, 'wissensbaum-erhalt.mjs')

// Inventur
const inv = inventur('K47–K49 und K16b, K1. Lehre 214 und Lehre 29.11.2026. `tools/a.mjs` und tools/b.mjs ohne Backticks, `C:/x/y.md`')
assert.deepEqual([...inv.k].sort(), ['K1', 'K16b', 'K47', 'K48', 'K49'], 'Spanne aufgelöst, Buchstabe bleibt')
assert.deepEqual([...inv.lehre], ['Lehre 214'], 'Lehre mit Datum ist keine Nummer')
assert.deepEqual([...inv.pfade], ['tools/a.mjs'], 'nur Repo-Pfade in Backticks')
assert.equal(inventur('RK5 K5x0 K12-K13').k.has('K5'), false, 'K nach Buchstabe zählt nicht')
assert.deepEqual([...inventur('K12-K13').k].sort(), ['K12', 'K13'], 'Spanne mit Bindestrich')

// Vergleich
const VORHER = 'Regel K4 (Lehre 256), Werkzeug `tools/bau-vergleich.mjs`.'
const voll = vergleiche(VORHER, ['Kern: K4', 'Archiv: Lehre 256 `tools/bau-vergleich.mjs`'])
assert.deepEqual(voll.fehlt, [], 'auf Kern und Archiv verteilt: alles erhalten')
assert.deepEqual(voll.zaehler, { k: '1/1', lehre: '1/1', pfade: '1/1' })
assert.equal(voll.gesamt, 3)
assert.deepEqual(vergleiche(VORHER, ['Lehre 256 `tools/bau-vergleich.mjs`']).fehlt, ['fehlt: K4'], 'K-Nummer fehlt')
assert.deepEqual(vergleiche(VORHER, ['K4 `tools/bau-vergleich.mjs`']).fehlt, ['fehlt: Lehre 256'], 'Lehre fehlt')
assert.deepEqual(vergleiche(VORHER, ['K4 Lehre 256 tools/bau-vergleich.mjs']).fehlt, ['fehlt: tools/bau-vergleich.mjs'], 'Pfad ohne Backticks zählt nicht')
assert.deepEqual(vergleiche(VORHER, ['K40 Lehre 2560']).fehlt.slice(0, 2), ['fehlt: K4', 'fehlt: Lehre 256'], 'K40/Lehre 2560 sind nicht K4/Lehre 256')
assert.equal(vergleiche('nichts', ['x']).gesamt, 0)
assert.deepEqual(vergleiche('`tools/a.mjs`', ['ende `tools/a.mjs', 'b` anfang']).fehlt, ['fehlt: tools/a.mjs'], 'offener Backtick paart sich nicht über die Dateigrenze')

// Prozess
const wurzel = mkdtempSync(join(tmpdir(), 'wb-erhalt-'))
try {
  const vorher = join(wurzel, 'vorher.md')
  writeFileSync(vorher, VORHER)
  const baum = join(wurzel, 'baum')
  mkdirSync(join(baum, 'archiv'), { recursive: true })
  writeFileSync(join(baum, 'kern.md'), 'K4 `tools/bau-vergleich.mjs`')
  writeFileSync(join(baum, 'archiv', 'anlaesse.md'), 'Lehre 256')
  writeFileSync(join(baum, 'archiv', 'notiz.txt'), 'K99')
  const lauf = (...a) => spawnSync(process.execPath, [WERKZEUG, ...a], { encoding: 'utf8', timeout: 30000 })

  const gruen = lauf('--vorher', vorher, baum)
  assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
  assert.match(gruen.stdout, /^Erhalt: K 1\/1, Lehre 1\/1, Pfade 1\/1 \(2 Nachher-Dateien\)$/m, 'Ordner rekursiv, nur .md')

  const rot = lauf('--vorher', vorher, join(baum, 'kern.md'))
  assert.equal(rot.status, 1, rot.stdout)
  assert.match(rot.stdout, /^fehlt: Lehre 256$/m)
  assert.match(rot.stdout, /^Erhalt: K 1\/1, Lehre 0\/1, Pfade 1\/1 \(1 Nachher-Dateien\)$/m)

  const leer = join(wurzel, 'leer.md')
  writeFileSync(leer, 'ohne Inventur')
  const leerLauf = lauf('--vorher', leer, baum)
  assert.equal(leerLauf.status, 1, 'leere Vorher-Inventur ist rot')
  assert.match(leerLauf.stderr, /Vorher-Inventur leer/)

  const ohneZiel = lauf('--vorher', vorher)
  assert.equal(ohneZiel.status, 2)
  assert.match(ohneZiel.stderr, /^Aufruf: node tools\/wissensbaum-erhalt\.mjs/m)
  assert.equal(lauf(baum).status, 2, 'ohne --vorher')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('wissensbaum-erhalt ok: Inventur, Vergleich je Art, Archiv-Fund, leere Inventur, Aufruffehler')
