/**
 * Test zu tools/pr-vorpruefung-lint.mjs: die Lint-Aufrufe aus package.json, die Auswahl je Diff, „kann nicht laufen“ ist rot, und die
 * ganze Vorprüfung im Wegwerf-Repo mit den zwei Fehlern aus PR 7960 (unbekannter Name in einem neuen Test, Browser-Test ohne Netzsperre).
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { lintBefehle, lintLaeufe, lintNetzRot, netzLaeufe } from './pr-vorpruefung-lint.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

const REPO = resolve(import.meta.dirname, '..')
const paket = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'))

// Die echte Kette: drei Aufrufe mit ihrer Konfiguration. Ändert sie ihre Form, fällt das hier auf und nicht erst als fehlender Lint.
const befehle = lintBefehle(paket.scripts)
assert.deepEqual(befehle, [
  { optionen: [], ziele: ['web/src'] },
  { optionen: ['-c', 'eslint.mjs-skripte.config.js'], ziele: ['pipeline', 'tools'] },
  { optionen: ['--config', 'extension/eslint.config.mjs'], ziele: ['extension/*.js'] },
])
assert.deepEqual(lintBefehle({ a: 'tsc && eslint --max-warnings=0 x; node y eslint z' }), [{ optionen: ['--max-warnings=0'], ziele: ['x'] }])

// Je Aufruf nur seine Dateien; ohne Datei kein Lauf (eslint läse sonst alles)
const args = (dateien) => lintLaeufe(befehle, dateien).map((l) => l.args)
assert.deepEqual(args(['web/src/a.tsx', 'tools/b.test.mjs', 'pipeline/c.mjs', 'extension/d.js']), [
  ['--no-warn-ignored', 'web/src/a.tsx'],
  ['-c', 'eslint.mjs-skripte.config.js', '--no-warn-ignored', 'tools/b.test.mjs', 'pipeline/c.mjs'],
  ['--config', 'extension/eslint.config.mjs', '--no-warn-ignored', 'extension/d.js'],
])
assert.deepEqual(args(['web/srcx/a.ts', 'shared/b.ts', 'extension/unter/c.js', 'tools/d.json', 'docs/e.md']), [])
assert.equal(lintLaeufe(befehle, ['tools/a.mjs'])[0].name, 'eslint -c eslint.mjs-skripte.config.js pipeline tools')

// Ziel mit Schrägstrich am Ende und mit Punkt im Namen
const ziele = lintLaeufe([{ optionen: [], ziele: ['tools/', 'x/a.js'] }], ['tools/a.mjs', 'x/a.js', 'x/abjs.js'])
assert.deepEqual(ziele[0].args, ['--no-warn-ignored', 'tools/a.mjs', 'x/a.js'])

// Netz-Wächter: nur Code-Dateien; ändert sich er selbst oder seine Ausnahmenliste, alle Dateien
const netz = (geaendert, vorhanden = geaendert) => netzLaeufe(geaendert, vorhanden).map((l) => l.args)
assert.deepEqual(netz(['tools/a.test.mjs', 'docs/b.md', 'web/src/c.tsx']), [['--dateien', 'tools/a.test.mjs', 'web/src/c.tsx']])
assert.deepEqual(netz(['docs/b.md']), [])
assert.deepEqual(netz(['tools/test-netz-ausnahmen.json']), [[]])
assert.deepEqual(netz(['tools/test-netz-wache.mjs'], []), [[]])

const wurzel = mkdtempSync(join(tmpdir(), 'vorpruefung-lint-'))
const schreibeIn = (ordner, dateien) => {
  for (const [pfad, text] of Object.entries(dateien)) {
    mkdirSync(dirname(join(ordner, pfad)), { recursive: true })
    writeFileSync(join(ordner, pfad), text)
  }
}
try {
  // Kann nicht laufen: die Kette führt beide, Werkzeug bzw. Paket fehlt → rot mit Grund, nichts gestartet
  const ohne = join(wurzel, 'ohne')
  schreibeIn(ohne, { 'package.json': '{"scripts":{"l":"eslint tools"}}', 'tools/check-logic-liste.txt': 'tools/test-netz-wache.mjs\n', 'tools/a.mjs': '' })
  const gefahren = []
  const fahre = (...a) => (gefahren.push(a), [])
  const rot = lintNetzRot(['tools/a.mjs', 'tools/weg.mjs'], ohne, fahre)
  assert.equal(rot.length, 2)
  assert.match(rot[0], /eslint tools nicht gelaufen: node_modules\/eslint\/bin\/eslint\.js fehlt/)
  assert.match(rot[1], /test-netz-wache.* nicht gelaufen: tools\/test-netz-wache\.mjs fehlt/)
  assert.deepEqual(gefahren, [])
  // Mit beiden Werkzeugen: die gelöschte Datei geht an keinen der Läufe
  const mitWerkzeug = join(wurzel, 'mit')
  schreibeIn(mitWerkzeug, { 'package.json': '{"scripts":{"l":"eslint tools"}}', 'tools/check-logic-liste.txt': 'tools/test-netz-wache.mjs\n', 'tools/a.mjs': '', 'node_modules/eslint/bin/eslint.js': '', 'tools/test-netz-wache.mjs': '' })
  assert.deepEqual(lintNetzRot(['tools/a.mjs', 'tools/weg.mjs'], mitWerkzeug, fahre), [])
  assert.deepEqual(gefahren.splice(0).map(([, , args]) => args), [['--no-warn-ignored', 'tools/a.mjs'], ['--dateien', 'tools/a.mjs']])
  // Was die Kette nicht fährt, läuft auch hier nicht
  schreibeIn(ohne, { 'package.json': '{}', 'tools/check-logic-liste.txt': '' })
  assert.deepEqual(lintNetzRot(['tools/a.mjs'], ohne, fahre), [])
  assert.deepEqual(gefahren, [])

  // Die zwei Fehler aus PR 7960, durch die ganze Vorprüfung als eigener Prozess
  const arbeit = join(wurzel, 'arbeit')
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: arbeit, stdio: 'ignore', timeout: 60_000 })
  const werkzeuge = ['uhr-in-tests.mjs', 'ratsche-main.mjs', 'netz-exit.mjs', 'text-vorfilter.mjs', 'test-netz-wache.mjs', 'test-kind-frist.mjs']
  schreibeIn(arbeit, {
    'package.json': JSON.stringify({ type: 'module', scripts: { 'check:hooks': paket.scripts['check:hooks'] } }),
    'eslint.config.js': 'export default []\n',
    'eslint.mjs-skripte.config.js': readFileSync(join(REPO, 'eslint.mjs-skripte.config.js'), 'utf8'),
    'tools/check-logic-liste.txt': 'tools/test-netz-wache.mjs\n',
    'tools/test-netz-ausnahmen.json': '{}\n',
    'tools/test-kind-frist-stand.json': '{}\n',
    'tools/uhr-in-tests-grenzen.json': JSON.stringify({ erlaubt: 0, erlaubtIndirekt: 99, erlaubtVorgabe: 99, erlaubtLaufzeit: 99, erlaubtPipeline: 99, erlaubtIntern: 99 }),
    'tools/umfang-pruefen.mjs': "console.log('ok')\n",
    'tools/pr-nachrechnen-bot-pfade.test.mjs': "console.log('ok')\n",
    '.gitignore': 'node_modules\n',
  })
  for (const w of werkzeuge) copyFileSync(join(import.meta.dirname, w), join(arbeit, 'tools', w))
  symlinkSync(join(REPO, 'node_modules'), join(arbeit, 'node_modules'), 'junction')
  git('init', '-q', '-b', 'main')
  git('add', '.')
  git('commit', '-q', '-m', 'basis')
  git('remote', 'add', 'origin', arbeit)
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('checkout', '-q', '-b', 'fix/x')
  const starte = () => {
    git('add', '.')
    git('commit', '-q', '-m', 'x')
    const env = { ...process.env, PR_BASIS: 'main', PR_PRIVAT_ORDNER: '', VORPRUEFUNG_TESTS: 'aus', ...schalterFest(false, {}) }
    delete env.PR_TEXT
    const r = spawnSync(process.execPath, [join(import.meta.dirname, 'pr-vorpruefung.mjs'), '--titel', 'tools/neu.test.mjs neu\nPatch Notes: keine – Technik'], { cwd: arbeit, env, encoding: 'utf8', timeout: 90_000, windowsHide: true })
    return { status: r.status, fehler: r.stderr }
  }
  const START = 'const b = await chromium.launch()\nconst s = await b.newPage()\n'
  // Zusammengesetzt: nur Beispielcode, dieser Test startet keinen Browser und braucht keine Weiche (browser-weiche.test.mjs)
  const PAKET = 'playwright'
  schreibeIn(arbeit, { 'tools/neu.test.mjs': `import { chromium } from '${PAKET}'\n${START}await s.evaluate(() => new DOMMatrix())\n` })
  const beide = starte()
  assert.equal(beide.status, 1, beide.fehler)
  assert.match(beide.fehler, /eslint -c eslint\.mjs-skripte\.config\.js pipeline tools rot:[^]*'DOMMatrix' is not defined/)
  assert.match(beide.fehler, /test-netz-wache\) rot:[^]*✖ tools\/neu\.test\.mjs: startet einen Browser ohne Catch-all-route/)
  schreibeIn(arbeit, { 'tools/neu.test.mjs': `import { chromium } from '${PAKET}'\n${START}await s.route('**/*', (r) => r.abort())\n` })
  const gut = starte()
  assert.equal(gut.status, 0, gut.fehler)
} finally {
  // Erst den Verweis lösen, nie sein Ziel löschen
  try {
    unlinkSync(join(wurzel, 'arbeit', 'node_modules'))
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
  }
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('pr-vorpruefung-lint.test: ok')
