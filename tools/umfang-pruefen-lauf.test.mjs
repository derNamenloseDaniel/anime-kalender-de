/**
 * Volllauf von tools/umfang-pruefen.mjs im Wegwerf-Repo (Issue 5487): Zweig wächst in der Luft unter der festen Zahl → rot; rotes main lässt
 * senkende Commits durch; `--festschreiben` misst nie gegen die Basis. Dazu die Konvexität (Restrisiko, siehe docs/wissen/betrieb.md): zwei
 * PR, die je +10 Zeilen in dieselbe Datei legen, sind einzeln grün und zusammen rot; nur eine Messung des Merge-Stands (Ansatz a) fängt das.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gegenGrenzen, vermessen } from './umfang-pruefen.mjs'

const tools = fileURLToPath(new URL('.', import.meta.url))
const R = mkdtempSync(join(tmpdir(), 'umfang-lauf-'))
const git = (...args) => execFileSync('git', ['-C', R, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', timeout: 30_000 }).trim()
const datei = (zeilen, name = 'a.js') => writeFileSync(join(R, 'extension', name), Array.from({ length: zeilen - 1 }, (_, i) => `x${i}()`).join('\n') + '\n')
const festeGrenze = () => JSON.parse(readFileSync(join(R, 'tools/umfang-grenzen.json'), 'utf8')).ueberlaenge.extension.dateien
const laufMit = (env, ...args) => {
  const r = spawnSync(process.execPath, [join(R, 'tools/umfang-pruefen.mjs'), ...args], { cwd: R, encoding: 'utf8', timeout: 60_000, env: { ...process.env, GITHUB_BASE_REF: '', ...env } })
  return { exit: r.status, text: r.stdout + r.stderr }
}
const lauf = (...args) => laufMit({}, ...args)
const commit = (m) => {
  git('add', '-A')
  git('commit', '-q', '-m', m)
}
try {
  mkdirSync(join(R, 'tools'))
  mkdirSync(join(R, 'extension'))
  for (const f of ['umfang-pruefen.mjs', 'umfang-basis.mjs', 'umfang-ketten.mjs', 'ratsche-main.mjs', 'netz-exit.mjs']) copyFileSync(join(tools, f), join(R, 'tools', f))
  symlinkSync(join(tools, '..', 'node_modules'), join(R, 'node_modules'), 'dir')
  const grenzen = { ueberlaenge: { extension: { funktionen: 0, dateien: 100, ketten: 0 }, tools: { funktionen: 9999, dateien: 9999, ketten: 9999 } } }
  writeFileSync(join(R, 'tools/umfang-grenzen.json'), JSON.stringify(grenzen))
  git('init', '-q', '-b', 'main')
  datei(850) // Überlänge 50, feste Grenze 100: 50 Zeilen Luft
  commit('basis')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')

  assert.equal(lauf().exit, 0, 'main = origin/main, 50 ≤ 100')
  datei(960)
  assert.equal(lauf().exit, 1, 'main = origin/main: feste Zahl gilt weiter (160 > 100)')
  datei(850)

  git('checkout', '-q', '-b', 'zweig')
  datei(851)
  const luft = lauf()
  assert.equal(luft.exit, 1, 'Zweig wächst in der Luft unter der festen Zahl (51 > Basis 50)')
  assert.match(luft.text, /51 statt höchstens 50/)
  datei(850)
  assert.equal(lauf().exit, 0, 'Stand = Basis: grün')
  datei(851)
  commit('wachsen')
  datei(850)
  assert.equal(lauf().exit, 0, 'Arbeitsbaum zurück auf den Stand der Basis: grün (die Basis kommt aus dem Commit, nicht aus dem Arbeitsbaum)')
  datei(851)

  // --festschreiben misst gegen die feste Zahl, nie gegen die Basis: 51 ≤ 100 wird übernommen (gesunken von 100)
  assert.equal(lauf('--festschreiben').exit, 0, 'festschreiben auf einem Zweig über der Basis, unter der festen Zahl')
  assert.equal(festeGrenze(), 51)
  writeFileSync(join(R, 'tools/umfang-grenzen.json'), JSON.stringify(grenzen))

  // rotes main (Überlänge 200 > fest 100): senken geht, gleich geht, wachsen nicht
  git('checkout', '-q', 'main')
  datei(1000)
  commit('rot')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  git('checkout', '-q', '-b', 'zweig2')
  datei(950)
  assert.equal(lauf().exit, 0, 'rotes main, Zweig senkt auf 150')
  datei(1000)
  assert.equal(lauf().exit, 0, 'rotes main, Zweig gleich')
  datei(1001)
  assert.equal(lauf().exit, 1, 'rotes main, Zweig wächst')
  git('checkout', '-q', '-f', 'main')
  assert.equal(lauf().exit, 1, 'rotes main selbst bleibt rot (feste Zahl)')

  // PR nach zug (tools/ratsche-main.mjs): eigene Datei erlaubt 250, origin/main nur 100 → es gilt das Minimum (ohne Basis-Commit die feste Zahl).
  writeFileSync(join(R, 'tools/umfang-grenzen.json'), JSON.stringify({ ueberlaenge: { ...grenzen.ueberlaenge, extension: { funktionen: 0, dateien: 250, ketten: 0 } } }))
  assert.equal(lauf().exit, 0, 'ohne Basis zug: eigene Datei 250 hält Überlänge 200')
  const zug = laufMit({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' })
  assert.equal(zug.exit, 1, `Basis zug: main erlaubt 100, rot: ${zug.text}`)
  assert.match(zug.text, /200 statt höchstens 100/)
  // Gegenstück Netz: origin/main fehlt und der Remote ist nicht erreichbar (kein origin): Exit 3 = nicht prüfbar mit Zeile „Netz: …“, kein Verstoß.
  git('update-ref', '-d', 'refs/remotes/origin/main')
  const netz = laufMit({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' })
  assert.equal(netz.exit, 3, `Basis zug, main nicht holbar: Exit 3: ${netz.text}`)
  assert.match(netz.text, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
  git('update-ref', 'refs/remotes/origin/main', 'main')
  writeFileSync(join(R, 'tools/umfang-grenzen.json'), JSON.stringify(grenzen))

  // --wurzel (Abfahrt des Zugs): anderer Ordner gegen dessen feste Zahlen; ohne Schalter misst derselbe Aufruf den eigenen Ordner (Überlänge 200, rot).
  const anderer = join(R, 'anderer')
  const wurzelLauf = (laenge, grenze) => {
    writeFileSync(join(anderer, 'extension/b.js'), Array.from({ length: laenge - 1 }, (_, i) => `x${i}()`).join('\n') + '\n')
    writeFileSync(join(anderer, 'tools/umfang-grenzen.json'), JSON.stringify({ ueberlaenge: { extension: { funktionen: 0, dateien: grenze, ketten: 0 } } }))
    return lauf('--wurzel', anderer)
  }
  for (const o of ['extension', 'tools']) mkdirSync(join(anderer, o), { recursive: true })
  execFileSync('git', ['init', '-q', '-b', 'main', anderer], { timeout: 30_000 })
  // Datei im Index, im Ordner gelöscht: zählt nicht und stört nicht
  writeFileSync(join(anderer, 'extension/weg.js'), 'x()\n')
  execFileSync('git', ['-C', anderer, 'add', 'extension/weg.js'], { timeout: 30_000 })
  rmSync(join(anderer, 'extension/weg.js'))
  const haelt = wurzelLauf(850, 50)
  assert.equal(haelt.exit, 0, 'anderer Ordner hält seine Zahl genau ein (50 ≤ 50), obwohl der eigene Ordner rot ist')
  assert.equal(haelt.text, `Umfang in Ordnung (${anderer}, feste Zahlen).\n`)
  const drueber = wurzelLauf(851, 50)
  assert.equal(drueber.exit, 1, 'anderer Ordner eine Zeile darüber: rot')
  assert.equal(drueber.text, '✖ extension: Überlänge der dateien 51 statt höchstens 50\n')
  assert.notEqual(lauf('--wurzel').exit, 0, 'ohne Ordner: kein Urteil, nie grün')
  assert.notEqual(lauf('--wurzel', join(R, 'fehlt')).exit, 0, 'Ordner fehlt: nie grün')
  rmSync(anderer, { recursive: true, force: true })

  // Konvexität: a.js 790 Zeilen (ohne Überlänge), b.js 900 (Überlänge 100 = Grenze); zwei PR je +10 in a.js
  const zeilen = (n) => Array.from({ length: n - 1 }, (_, i) => `x${i}()`).join('\n') + '\n'
  const stand = (a) => vermessen(['extension/a.js', 'extension/b.js'], (p) => (p === 'extension/a.js' ? zeilen(a) : zeilen(900))).stand
  const erlaubt = { ueberlaenge: { extension: { funktionen: 0, dateien: 100, ketten: 0 } } }
  const rot = (s, e = erlaubt) => gegenGrenzen(s, e).zuViel.length > 0
  assert.ok(!rot(stand(790)) && !rot(stand(800)), 'jeder der beiden PR einzeln: Überlänge von a.js bleibt 0 (800 Zeilen), grün')
  assert.ok(rot(stand(810)), 'main nach beiden Merges: a.js 810, Überlänge 110 > 100, rot')
  console.log('umfang-pruefen-lauf: ok')
} finally {
  rmSync(R, { recursive: true, force: true })
}
