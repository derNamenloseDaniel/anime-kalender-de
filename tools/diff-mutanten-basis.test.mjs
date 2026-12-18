/**
 * Test für die Standardbasis von diff-mutanten (N-189): ohne `--basis` gilt origin/zug, wenn der Kopf von zug abzweigt, sonst origin/main;
 * `--basis` gewinnt; die erste Ausgabezeile nennt die Wahl. Befund N-170/N-178: Der Diff gegen origin/main enthielt fremde Zug-Dateien,
 * der Lauf mutierte sie oder brach ab. Alles läuft in einem Wegwerf-Repo unter os.tmpdir().
 * Aufruf: node tools/diff-mutanten-basis.test.mjs [werkzeug-ordner]   (Ordner: Stand der Werkzeuge, Vorgabe tools/ neben dieser Datei;
 * für den Basisbeleg ein Auszug des alten Standes).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Kopiermuster der Kulisse in fester Form: tools/kopierlisten-importgraph.test.mjs prüft, dass die Importe der kopierten Werkzeuge darin vorkommen.
const KOPIE_MUSTER = /^(mutation|mutantenname-|ratsche-basis|pr-basis|zug-aktiv|kind-mit-limit|diff-mutanten|flags-pruefen)/
const hier = dirname(fileURLToPath(import.meta.url))
const quelle = resolve(process.argv[2] ?? hier)

// Reine Wahl mit Attrappe-git: Antworten je Aufruf, null = git scheitert.
const attrappe = (mbZug, mbMain, vorfahr) => (a) => {
  if (a[0] === 'merge-base' && a[1] === 'origin/zug') return mbZug
  if (a[0] === 'merge-base' && a[1] === 'origin/main') return mbMain
  if (a[1] === '--is-ancestor') return vorfahr ? '' : null
  throw new Error(`unerwarteter Aufruf ${a.join(' ')}`)
}
const { basisWaehlen } = await import(join(quelle, 'diff-mutanten.mjs'))
assert.deepEqual(basisWaehlen([], attrappe('z1', 'm0', true)), { ref: 'origin/zug', grund: 'Kopf stammt von zug' }, 'Zweig von zug')
assert.deepEqual(basisWaehlen([], attrappe('m0', 'm0', true)), { ref: 'origin/main', grund: 'Standard' }, 'gleiche Merge-Basis (Zweig von main)')
assert.equal(basisWaehlen([], attrappe('z1', 'm0', false)).ref, 'origin/main', 'main-Basis ist kein Vorfahr der zug-Basis')
assert.equal(basisWaehlen([], attrappe(null, 'm0', true)).ref, 'origin/main', 'kein origin/zug')
assert.equal(basisWaehlen([], attrappe('z1', null, true)).ref, 'origin/main', 'kein origin/main')
assert.deepEqual(basisWaehlen(['--basis', 'fix/x'], attrappe('z1', 'm0', true)), { ref: 'fix/x', grund: '--basis' }, '--basis gewinnt')
console.log('  ✓ reine Wahl')

const wurzel = mkdtempSync(join(tmpdir(), 'diff-mutanten-basis-'))
const git = (...a) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
}
const schreibe = (p, t) => writeFileSync(join(wurzel, p), t)
const lauf = (...args) => spawnSync(process.execPath, [join('tools', 'diff-mutanten.mjs'), '--liste', '--ohne-coverage', ...args], { cwd: wurzel, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] })
const dateienIn = (json) => [...new Set(JSON.parse(json).map((m) => m.aenderungen[0].datei))].sort()

try {
  mkdirSync(join(wurzel, 'tools'))
  for (const n of readdirSync(quelle)) {
    if (KOPIE_MUSTER.test(n) &&!n.endsWith('.test.mjs')) cpSync(join(quelle, n), join(wurzel, 'tools', n), { recursive: true })
  }
  symlinkSync(join(hier, '..', 'node_modules'), join(wurzel, 'node_modules'), 'junction')
  schreibe('.gitignore', 'node_modules\n')
  for (const n of ['probe', 'fremd']) {
    schreibe(`tools/${n}.mjs`, 'export const f = (x) => x + 1\n')
    schreibe(`tools/${n}.test.mjs`, `import { f } from './${n}.mjs'\nif (f(1) !== 2) process.exit(1)\n`)
  }
  git('init', '-q', '-b', 'main')
  git('add', '-A')
  git('commit', '-q', '-m', 'basis')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  // zug liegt vor main: eine fremde Änderung an fremd.mjs
  git('switch', '-q', '-c', 'zug')
  schreibe('tools/fremd.mjs', 'export const f = (x) => x + 1 // fremd\nexport const h = (x) => x * 3\n')
  git('commit', '-q', '-a', '-m', 'zug-aenderung')
  git('update-ref', 'refs/remotes/origin/zug', 'HEAD')
  // Zweig von zug: eigene Änderung an probe.mjs
  git('switch', '-q', '-c', 'feat-zug')
  schreibe('tools/probe.mjs', 'export const f = (x) => x + 1 // eigen\nexport const g = (x) => x * 2\n')
  git('commit', '-q', '-a', '-m', 'eigen')
  let r = lauf()
  assert.equal(r.status, 0, `Zweig von zug: Exit ${r.status}\n${r.stderr.slice(0, 400)}`)
  assert.ok(r.stderr.split('\n')[0].includes('Basis origin/zug'), `Zweig von zug: erste Zeile nennt die Basis nicht\n${r.stderr.slice(0, 300)}`)
  assert.deepEqual(dateienIn(r.stdout), ['tools/probe.mjs'], 'Zweig von zug: nur eigene Dateien im Diff')
  console.log('  ✓ Zweig von zug: Basis origin/zug, nur eigene Dateien')
  // --basis gewinnt: gegen origin/main liegt die Zug-Datei wieder im Diff
  r = lauf('--basis', 'origin/main')
  assert.ok(r.stderr.split('\n')[0].includes('Basis origin/main (--basis)'), `--basis: erste Zeile\n${r.stderr.slice(0, 300)}`)
  assert.deepEqual(dateienIn(r.stdout), ['tools/fremd.mjs', 'tools/probe.mjs'], '--basis origin/main: auch die Zug-Datei')
  console.log('  ✓ --basis gewinnt')
  // Zweig von main (zug liegt davor, enthält ihn nicht): wie bisher origin/main
  git('switch', '-q', '-c', 'feat-main', 'main')
  schreibe('tools/probe.mjs', 'export const f = (x) => x + 1 // eigen\nexport const g = (x) => x * 2\n')
  git('commit', '-q', '-a', '-m', 'eigen-main')
  r = lauf()
  assert.equal(r.status, 0, `Zweig von main: Exit ${r.status}\n${r.stderr.slice(0, 400)}`)
  assert.ok(r.stderr.split('\n')[0].includes('Basis origin/main'), `Zweig von main: erste Zeile\n${r.stderr.slice(0, 300)}`)
  assert.deepEqual(dateienIn(r.stdout), ['tools/probe.mjs'], 'Zweig von main: nur eigene Dateien')
  console.log('  ✓ Zweig von main: Basis origin/main')
  // main ist weitergelaufen, zug hat das noch nicht: die Merge-Basis mit zug liegt hinter der mit main, also origin/main
  git('switch', '-q', 'main')
  schreibe('tools/neu-auf-main.txt', 'x\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'main weiter')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('switch', '-q', '-c', 'feat-main2')
  schreibe('tools/probe.mjs', 'export const f = (x) => x + 1 // eigen2\nexport const g = (x) => x * 2\n')
  git('commit', '-q', '-a', '-m', 'eigen-main2')
  r = lauf()
  assert.ok(r.stderr.split('\n')[0].includes('Basis origin/main'), `Zweig von weiterem main: erste Zeile\n${r.stderr.slice(0, 300)}`)
  assert.deepEqual(dateienIn(r.stdout), ['tools/probe.mjs'], 'Zweig von weiterem main: nur eigene Dateien')
  console.log('  ✓ main weiter als zug: Basis origin/main')
  // großer Diff (> 1 MB git-Ausgabe, Standardpuffer von execFileSync): der Lauf bricht nicht ab
  schreibe('tools/gross.txt', `${'x'.repeat(99)}\n`.repeat(14000))
  git('add', '-A')
  git('commit', '-q', '-m', 'gross')
  r = lauf()
  assert.equal(r.status, 0, `großer Diff: Exit ${r.status}\n${r.stderr.slice(0, 300)}`)
  assert.deepEqual(dateienIn(r.stdout), ['tools/probe.mjs'], 'großer Diff: nur eigene Code-Dateien')
  console.log('  ✓ großer Diff über 1 MB')
  // ohne --liste steht die Basis in der ersten stdout-Zeile
  const v = spawnSync(process.execPath, [join('tools', 'diff-mutanten.mjs'), '--ohne-coverage', '--test', 'node -e "process.exit(0)"'], { cwd: wurzel, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] })
  assert.ok(v.stdout.split('\n')[0].includes('Basis origin/main'), `ohne --liste: erste stdout-Zeile\n${v.stdout.slice(0, 300)}${v.stderr.slice(0, 300)}`)
  console.log('  ✓ Basiszeile auch ohne --liste')
} finally {
  rmSync(join(wurzel, 'node_modules'), { force: true })
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('diff-mutanten-basis: ok')
