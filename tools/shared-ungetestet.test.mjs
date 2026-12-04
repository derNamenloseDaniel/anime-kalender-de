/** Gegenprobe zu `tools/shared-ungetestet.mjs`: Aufruf `node tools/shared-ungetestet.test.mjs`. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportierteFunktionen, gegenGrenzen, istTestdatei, messe } from './shared-ungetestet.mjs'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'shared-ungetestet.mjs')
const karte = (o) => new Map(Object.entries(o))
const FUNKTIONEN = 'export function eins() {}\nexport const zwei = () => 2\nexport async function drei() {}\nexport const vier = function () {}\n'

// Erkennung der Exporte: vier Funktionsformen zählen, Typen, Werte und Nicht-Exporte nicht.
assert.deepEqual(exportierteFunktionen('shared/m.ts', FUNKTIONEN), ['eins', 'zwei', 'drei', 'vier'])
assert.deepEqual(exportierteFunktionen('shared/m.ts', "export type T = 1\nexport const K = 5\nexport interface I {}\nfunction intern() {}\nexport const s = 'x'\nexport class C {}\n"), [])
for (const p of ['pipeline/check-a.ts', 'pipeline/check-a.mjs', 'tools/a.test.mjs', 'web/src/x/a.test.tsx', 'web/src/a.test.ts']) assert.equal(istTestdatei(p), true, p)
for (const p of ['tools/a.mjs', 'pipeline/a.ts', 'web/src/a.ts', 'shared/a.ts']) assert.equal(istTestdatei(p), false, p)

// Kommentar-Treffer zählt nicht als getestet (zwei Glieder): Zeilen- und Blockkommentar.
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'pipeline/check-a.ts': "// alpha wird hier nur erwähnt\n/* beta auch */\nconsole.log(1)\n",
  }))
  assert.equal(s.gesamt, 2, 'beide ungetestet, obwohl ihre Namen in Kommentaren stehen')
  assert.deepEqual(s.ungetestet.map((u) => u.name), ['alpha', 'beta'])
}
// Echter Treffer im Code zählt als getestet (zwei Glieder), auch in Test-Dateien unter tools/ und web/src/.
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'pipeline/check-a.ts': "import { alpha } from '../shared/a.ts'\nalpha()\n",
    'web/src/a.test.tsx': "import { beta } from '../../shared/a.ts'\nbeta()\n",
  }))
  assert.equal(s.gesamt, 0)
}
// Teil eines längeren Wortes ist kein Treffer (zwei Glieder).
{
  const s = messe(karte({
    'shared/a.ts': 'export function alpha() {}\nexport function beta() {}\n',
    'tools/x.test.mjs': 'alphaX(); xbeta(); beta_2()\n',
  }))
  assert.equal(s.gesamt, 2)
}
// Getrennt: Modul im Test genannt, Funktion nicht (zwei Glieder) gegen völlig unberührtes Modul (zwei Glieder).
{
  const s = messe(karte({
    'shared/m1.ts': 'export function a1() {}\nexport function a2() {}\nexport function genutzt() {}\n',
    'shared/m2.ts': 'export function b1() {}\n',
    'shared/m3.ts': 'export function c1() {}\nexport function c2() {}\n',
    'tools/y.test.mjs': "import { genutzt } from '../shared/m1.ts'\ngenutzt()\n",
  }))
  assert.equal(s.modulGetestet, 2, 'a1, a2 im Modul m1, das ein Test nennt')
  assert.equal(s.unberuehrt, 3, 'b1, c1, c2 in Modulen, die kein Test nennt')
  assert.equal(s.gesamt, 5)
  assert.deepEqual(s.ungetestet.filter((u) => u.art === 'modulGetestet').map((u) => u.name), ['a1', 'a2'])
  assert.equal(s.funktionen, 6)
}
// Nur shared/*.ts zählt: andere Ordner, Unterordner und Testdateien in shared/ nicht.
assert.equal(messe(karte({ 'pipeline/p.ts': 'export function p() {}\n', 'shared/sub/u.ts': 'export function u() {}\n', 'shared/t.test.ts': 'export function t() {}\n', 'shared/m.ts': 'export function m() {}\n' })).gesamt, 1)
// Ein Modulname nur im Kommentar macht das Modul nicht „getestet“.
assert.equal(messe(karte({ 'shared/m.ts': 'export function f() {}\n', 'tools/y.test.mjs': "// import '../shared/m.ts'\n1\n" })).unberuehrt, 1)

// Ratsche: gegen die Grenzdatei und gegen die Basis.
const stand = { gesamt: 5, unberuehrt: 3 }
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }).fehler.length, 0, 'gleich ist grün')
assert.equal(gegenGrenzen(stand, { gesamt: 4, unberuehrt: 3 }).fehler.length, 1, 'gesamt um eins zu hoch')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 2 }).fehler.length, 1, 'unberührt um eins zu hoch')
assert.deepEqual(gegenGrenzen(stand, { gesamt: 9, unberuehrt: 3 }).neu, { gesamt: 5, unberuehrt: 3 }, 'gesunken wird übernommen')
assert.deepEqual(gegenGrenzen({ gesamt: 9, unberuehrt: 9 }, { gesamt: 5, unberuehrt: 3 }).neu, { gesamt: 5, unberuehrt: 3 }, 'erhöht nie')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 5, unberuehrt: 3 }).fehler.length, 0, 'Basis gleich')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 4, unberuehrt: 3 }).fehler.length, 1, 'Grenze höher als Basis (gesamt)')
assert.equal(gegenGrenzen(stand, { gesamt: 5, unberuehrt: 3 }, { gesamt: 5, unberuehrt: 2 }).fehler.length, 1, 'Grenze höher als Basis (unberührt)')
assert.equal(gegenGrenzen(stand, { gesamt: 5 }).fehler.length, 1, 'fehlende Grenze ist rot')
console.log('  ✓ Zählung und Ratsche')

// Prozess im Wegwerf-Repo: Exit-Code und Schlusszeile; der Kommentar-Treffer ist rot, der echte grün.
const wurzel = mkdtempSync(join(tmpdir(), 'shared-ungetestet-'))
const git = (...a) => execFileSync('git', a, { cwd: wurzel, windowsHide: true, timeout: 60000, stdio: 'ignore' })
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
const lauf = (...a) => spawnSync(process.execPath, [WERKZEUG, wurzel, ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
try {
  git('init', '-q')
  schreibe('shared/a.ts', 'export function alpha() {}\nexport function beta() {}\n')
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":0,"unberuehrt":0}\n')
  schreibe('pipeline/check-a.ts', "// alpha beta\nimport '../shared/a.ts'\n")
  git('add', '-A')
  let r = lauf()
  assert.equal(r.status, 1, `Kommentar-Treffer muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /„gesamt“ steht bei 2 statt höchstens 0/)
  schreibe('pipeline/check-a.ts', "import { alpha, beta } from '../shared/a.ts'\nalpha(); beta()\n")
  r = lauf()
  assert.equal(r.status, 0, `echter Treffer muss grün sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stdout, /0 von 2 exportierten Funktionen/)
  // Festschreiben senkt, erhöht nie.
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":7,"unberuehrt":7}\n')
  r = lauf('--festschreiben')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(readFileSync(join(wurzel, 'tools/shared-ungetestet-grenzen.json'), 'utf8')), { gesamt: 0, unberuehrt: 0 })
  schreibe('pipeline/check-a.ts', '1\n')
  r = lauf('--festschreiben')
  assert.equal(r.status, 1, 'Festschreiben erhöht nie')
  console.log('  ✓ Prozess')

  // PR-Ereignis: Basis ist HEAD^1 des Merge-Commits; eine höhere Grenze als dort ist rot, eine gleiche grün.
  const commit = (nachricht) => git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '-q', '-m', nachricht)
  const pr = () => lauf_mit('pull_request')
  function lauf_mit(ereignis) {
    return spawnSync(process.execPath, [WERKZEUG, wurzel], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: ereignis } })
  }
  schreibe('pipeline/check-a.ts', "import { alpha, beta } from '../shared/a.ts'\nalpha(); beta()\n")
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":0,"unberuehrt":0}\n')
  git('add', '-A')
  commit('basis')
  git('checkout', '-q', '-b', 'seite')
  schreibe('tools/shared-ungetestet-grenzen.json', '{"gesamt":5,"unberuehrt":5}\n')
  git('add', '-A')
  commit('seite')
  git('checkout', '-q', '-')
  schreibe('README.md', 'x\n')
  git('add', '-A')
  commit('main weiter')
  git('-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  r = pr()
  assert.equal(r.status, 1, `höhere Grenze als auf der Basis muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /höher als auf der Basis \(0\)/)
  assert.equal(lauf_mit('').status, 0, 'ohne PR-Ereignis gilt nur die Grenzdatei')
  console.log('  ✓ Basis im PR-Ereignis')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('shared-ungetestet.test: ok')
