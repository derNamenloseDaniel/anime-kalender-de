/**
 * Verdrahtung von tools/ratsche-main.mjs in den Wächtern, deren Grenzdatei der Bestandsbau auf main senkt (08.12.2026, Fahrt-PR 6293):
 * heute-utc, uhr-in-tests, design-klassen, stumme-pfade. Kulisse je Wächter wie im Fall 6283: Zug-Stand (HEAD) mit eigener, höherer Grenze,
 * origin/main danach per Festschreiben gesenkt. PR nach zug → rot; ohne Basis zug → grün wie vorher. shared- und detektiv-ungetestet prüfen
 * tools/ratsche-main.test.mjs bzw. ihre eigenen Tests, umfang-pruefen tools/umfang-pruefen-lauf.test.mjs.
 * Aufruf: node tools/ratsche-main-verdrahtung.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const TOOLS = dirname(fileURLToPath(import.meta.url))
const ZUG = { GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' }
const OHNE = { GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '' }
const ordner = mkdtempSync(join(tmpdir(), 'ratsche-verdrahtung-'))

/** Wegwerf-Repo: `dateien` und die eigene Grenzdatei im Zug-Stand; origin/main trägt `mainGrenzen` (Commit nach dem Zug-Stand, HEAD bleibt dort). */
function kulisse(name, dateien, grenzPfad, eigen, mainGrenzen) {
  const w = join(ordner, name)
  const git = (...a) => {
    const r = spawnSync('git', ['-C', w, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { encoding: 'utf8', timeout: 30000, windowsHide: true })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  const schreibe = (pfad, text) => {
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  mkdirSync(w, { recursive: true })
  git('init', '-q', '-b', 'zug')
  for (const [pfad, text] of Object.entries(dateien)) schreibe(pfad, text)
  schreibe(grenzPfad, JSON.stringify(eigen))
  git('add', '-A')
  git('commit', '-q', '-m', 'zug')
  git('checkout', '-q', '-b', 'main')
  schreibe(grenzPfad, JSON.stringify(mainGrenzen))
  git('commit', '-q', '-am', 'Bestand neu gebaut (festschreiben)')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('checkout', '-q', 'zug')
  return w
}

const lauf = (werkzeug, args, env) => spawnSync(process.execPath, [join(TOOLS, werkzeug), ...args], { encoding: 'utf8', timeout: 120000, windowsHide: true, env: { ...process.env, ...env } })

function beide(name, werkzeug, args, muster) {
  const gruen = lauf(werkzeug, args, OHNE)
  assert.equal(gruen.status, 0, `${name}: ohne Basis zug gilt die eigene Datei (grün): ${gruen.stdout}${gruen.stderr}`)
  const rot = lauf(werkzeug, args, ZUG)
  assert.equal(rot.status, 1, `${name}: PR nach zug, main erlaubt weniger: rot: ${rot.stdout}${rot.stderr}`)
  assert.match(rot.stdout + rot.stderr, muster, name)
  console.log(`  ✓ ${name}: grün ohne zug, rot mit Basis zug`)
}

try {
  {
    const w = kulisse('heute', { 'pipeline/a.ts': 'export const t = new Date().toISOString().slice(0, 10)\n' }, 'tools/heute-utc-grenzen.json', { erlaubt: 1 }, { erlaubt: 0 })
    beide('heute-utc', 'heute-utc.mjs', ['--quelle', w, '--grenzen', join(w, 'tools/heute-utc-grenzen.json')], /UTC-Tag .*: 1 statt höchstens 0/)
  }
  {
    const g = (n) => ({ erlaubt: n, erlaubtIndirekt: 9, erlaubtVorgabe: 9, erlaubtLaufzeit: 9, erlaubtPipeline: 9, erlaubtIntern: 9 })
    const w = kulisse('uhr', { 'tools/a.test.mjs': 'const jetzt = Date.now()\nconsole.log(jetzt)\n' }, 'tools/uhr-in-tests-grenzen.json', g(1), g(0))
    beide('uhr-in-tests', 'uhr-in-tests.mjs', ['--quelle', w, '--grenzen', join(w, 'tools/uhr-in-tests-grenzen.json')], /echter Uhr .*: 1 statt höchstens 0/)
  }
  {
    const w = kulisse('design', { 'web/src/Knopf.tsx': '<b className="text-slate-500">y</b>\n' }, 'tools/design-klassen-grenzen.json', { vorkommen: { 'slate-': 1 } }, { vorkommen: { 'slate-': 0 } })
    beide('design-klassen', 'design-klassen.mjs', ['--quelle', join(w, 'web/src'), '--grenzen', join(w, 'tools/design-klassen-grenzen.json')], /slate-: 1 statt höchstens 0/)
  }
  {
    const code = { 'pipeline/leer.ts': 'export function f() { try { g() } catch {} }\ndeclare function g(): void\n' }
    // Ausgangswerte vom Werkzeug selbst (Schlüsselform der Grenzdatei), main senkt jeden Eintrag um eins.
    const probe = join(ordner, 'stumm-probe')
    mkdirSync(join(probe, 'pipeline'), { recursive: true })
    writeFileSync(join(probe, 'pipeline/leer.ts'), code['pipeline/leer.ts'])
    const aus = join(ordner, 'stumm-aus.json')
    assert.equal(lauf('stumme-pfade.mjs', ['--wurzel', probe, '--grenzen', aus, '--ausgangswerte'], OHNE).status, 0)
    const eigen = JSON.parse(readFileSync(aus, 'utf8'))
    assert.ok(Object.values(eigen.code).some((n) => n > 0), `Kulisse ohne stummen catch: ${JSON.stringify(eigen)}`)
    const gesenkt = { ...eigen, code: Object.fromEntries(Object.entries(eigen.code).map(([p, n]) => [p, n - 1])) }
    const w = kulisse('stumm', code, 'grenzen/stumme-pfade-grenzen.json', eigen, gesenkt) // nicht unter tools/: eslint fände dort keine Quelldatei
    beide('stumme-pfade', 'stumme-pfade.mjs', ['--wurzel', w, '--grenzen', join(w, 'grenzen/stumme-pfade-grenzen.json'), '--git', w], /Neue stumme catch-Blöcke/)
    // Netz: derselbe Wächter, origin/main fehlt und der Remote ist nicht erreichbar → Exit 3 mit Zeile „Netz: …“.
    spawnSync('git', ['-C', w, 'update-ref', '-d', 'refs/remotes/origin/main'], { timeout: 30000, windowsHide: true })
    const netz = lauf('stumme-pfade.mjs', ['--wurzel', w, '--grenzen', join(w, 'grenzen/stumme-pfade-grenzen.json'), '--git', w], ZUG)
    assert.equal(netz.status, 3, `stumme-pfade ohne erreichbares main: Exit 3: ${netz.stdout}${netz.stderr}`)
    assert.match(netz.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
    console.log('  ✓ stumme-pfade: ohne erreichbares main Exit 3 mit Netz-Zeile')
  }
  {
    // pipeline/check-erstausgabe-ankuendigung-bestand.ts (Bestandsprüfung, Exit 3 ohne Zeile „VERSTÖSSE“): Remote weg → 3, main erlaubt weniger → 1 mit „VERSTÖSSE“.
    const w = kulisse('erstausgabe', { 'data/leer.yaml': "- anilistId: 1\n  von: '2018-11-15'\n" }, 'tools/erstausgabe-abruf-grenze.json', { erlaubt: 1 }, { erlaubt: 0 })
    const grenze = join(w, 'tools/erstausgabe-abruf-grenze.json')
    const ts = (env) => spawnSync(process.execPath, ['--import', 'tsx', join(TOOLS, '..', 'pipeline/check-erstausgabe-ankuendigung-bestand.ts'), '--grenze', grenze, join(w, 'data/leer.yaml')], { encoding: 'utf8', timeout: 120000, windowsHide: true, cwd: join(TOOLS, '..'), env: { ...process.env, ...env } })
    const gruen = ts(OHNE)
    assert.equal(gruen.status, 0, `ohne Basis zug (eigene Grenze): grün: ${gruen.stdout}${gruen.stderr}`)
    const rot = ts(ZUG)
    assert.equal(rot.status, 1, `main erreichbar, erlaubt weniger: Exit 1: ${rot.stdout}${rot.stderr}`)
    spawnSync('git', ['-C', w, 'update-ref', '-d', 'refs/remotes/origin/main'], { timeout: 30000, windowsHide: true })
    const netz = ts(ZUG)
    assert.equal(netz.status, 3, `ohne erreichbares main: Exit 3: ${netz.stdout}${netz.stderr}`)
    assert.match(netz.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
    assert.doesNotMatch(netz.stdout, /VERSTÖSSE/, 'Netzfehler nie als „VERSTÖSSE: n“ zählen')
    console.log('  ✓ erstausgabe-ankuendigung-bestand: Netz Exit 3 ohne VERSTÖSSE-Zeile, Verstoß Exit 1')
  }
  {
    // Fail closed im Wächter: PR nach zug, Grenzdatei im Repo, origin/main fehlt und ist nicht holbar (Remote nicht erreichbar) → nie still grün:
    // Exit 3 = nicht prüfbar (Netz) mit eigener Zeile „Netz: …“, in jedem Wächter mit wirksamOderNull (Soll-Literal 3; Verstoß bleibt Exit 1, siehe `beide`).
    const g = (n) => ({ erlaubt: n, erlaubtIndirekt: 9, erlaubtVorgabe: 9, erlaubtLaufzeit: 9, erlaubtPipeline: 9, erlaubtIntern: 9 })
    const faelle = [
      ['heute-utc', 'heute-utc.mjs', { 'pipeline/a.ts': 'export const t = 1\n' }, 'tools/heute-utc-grenzen.json', { erlaubt: 1 }, { erlaubt: 2 }, (w, gd) => ['--quelle', w, '--grenzen', gd]],
      ['uhr-in-tests', 'uhr-in-tests.mjs', { 'tools/a.test.mjs': 'console.log(1)\n' }, 'tools/uhr-in-tests-grenzen.json', g(1), g(2), (w, gd) => ['--quelle', w, '--grenzen', gd]],
      ['design-klassen', 'design-klassen.mjs', { 'web/src/Knopf.tsx': '<b>y</b>\n' }, 'tools/design-klassen-grenzen.json', { vorkommen: { 'slate-': 1 } }, { vorkommen: { 'slate-': 2 } }, (w, gd) => ['--quelle', join(w, 'web/src'), '--grenzen', gd]],
    ]
    for (const [name, werkzeug, dateien, grenzPfad, eigen, main, args] of faelle) {
      const w = kulisse(`ohne-main-${name}`, dateien, grenzPfad, eigen, main)
      spawnSync('git', ['-C', w, 'update-ref', '-d', 'refs/remotes/origin/main'], { timeout: 30000, windowsHide: true })
      const r = lauf(werkzeug, args(w, join(w, grenzPfad)), ZUG)
      assert.equal(r.status, 3, `${name} ohne erreichbares main: Exit 3 (nicht prüfbar), nie grün, kein Verstoß: ${r.stdout}${r.stderr}`)
      assert.match(r.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen .*nicht prüfbar, kein Urteil möglich \(Exit 3/m, name)
      assert.doesNotMatch(r.stderr, /Grenze auf origin\/main nicht lesbar/, name)
      console.log(`  ✓ ${name}: ohne erreichbares main Exit 3 mit Netz-Zeile`)
    }
  }
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('ratsche-main-verdrahtung.test: ok')
