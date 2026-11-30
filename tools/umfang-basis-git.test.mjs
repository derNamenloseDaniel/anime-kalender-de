/**
 * Test zur Git-Seite von tools/umfang-basis.mjs im Wegwerf-Repo: Zweig, main, losgelöst, ungeborener HEAD, Merge-Commit ohne origin/main,
 * echte Flachklone (Tiefe 1 und 2 wie die Kette), Mehrbyte-Inhalt, Umlaut-Pfad, mehrere Dateien, fehlende Datei.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { basisCommit, dateienAusCommit, liesAusCommit } from './umfang-basis.mjs'

const ordner = mkdtempSync(join(tmpdir(), 'umfang-basis-'))
const quelle = join(ordner, 'quelle')
const git = (wurzel, ...args) => execFileSync('git', ['-C', wurzel, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', timeout: 30_000 }).trim()
const g = (...args) => git(quelle, ...args)
const schreibe = (pfad, text) => {
  mkdirSync(join(quelle, pfad, '..'), { recursive: true })
  writeFileSync(join(quelle, pfad), text)
}
const warnungen = []
const warne = (t) => warnungen.push(t)
const basis = (wurzel) => basisCommit(wurzel, 'origin/main', warne)
try {
  mkdirSync(quelle)
  g('init', '-q', '-b', 'main')
  schreibe('tools/a.mjs', 'const ä = "日本語"\n')
  schreibe('tools/ü-umlaut.mjs', 'const zwei = 2\n')
  schreibe('tools/b.mjs', 'const b = "ß€"\n')
  schreibe('tools/lies-mich.md', '# kein Code\n')
  schreibe('tools/typen.d.ts', 'export {}\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis')
  const main = g('rev-parse', 'HEAD')
  g('update-ref', 'refs/remotes/origin/main', main)

  assert.equal(basis(quelle), null, 'auf main: feste Zahl, ohne Warnzeile')
  g('checkout', '-q', '--detach')
  assert.equal(basis(quelle), null, 'losgelöst auf main (Bestandsbau): feste Zahl')
  g('checkout', '-q', '-b', 'fix/x')
  assert.equal(basis(quelle), main, 'frischer Zweig ohne Commit: Basis')
  schreibe('tools/neu.mjs', 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'zweig')
  assert.equal(basis(quelle), main, 'Zweig mit Commit: Basis = main')
  assert.deepEqual(warnungen, [], 'bis hierhin keine Warnzeile')

  // Kette: Merge-Commit, kein origin/main (Checkout des Merge-Refs) → erster Elternteil
  g('checkout', '-q', '-b', 'merge', main)
  g('merge', '-q', '--no-ff', '-m', 'merge', 'fix/x')
  g('update-ref', '-d', 'refs/remotes/origin/main')
  assert.equal(basis(quelle), main, 'Merge-Commit ohne origin/main: erster Elternteil')
  assert.deepEqual(warnungen, [])

  // Echte Flachklone wie in der Kette: Tiefe 1 (Eltern fehlen, werden nachgeladen) und Tiefe 2
  for (const tiefe of ['1', '2']) {
    const klon = join(ordner, `klon${tiefe}`)
    execFileSync('git', ['clone', '-q', `--depth=${tiefe}`, '--branch', 'merge', `file://${quelle}`, klon], { timeout: 30_000 })
    assert.equal(git(klon, 'rev-parse', '--is-shallow-repository'), 'true')
    assert.equal(basis(klon), main, `Flachklon Tiefe ${tiefe}: Basis = erster Elternteil des Merge-Commits`)
    assert.deepEqual(dateienAusCommit(klon, main, ['tools'], (p) => p.endsWith('.mjs')).sort(), ['tools/a.mjs', 'tools/b.mjs', 'tools/ü-umlaut.mjs'], 'Bäume der Basis sind da')
  }
  assert.deepEqual(warnungen, [], 'Flachklone ohne Warnzeile')

  // Flachklon ohne Merge-Commit: keine Basis, Warnzeile
  const flach = join(ordner, 'flach')
  execFileSync('git', ['clone', '-q', '--depth=1', '--branch', 'fix/x', `file://${quelle}`, flach], { timeout: 30_000 })
  assert.equal(basis(flach), null)
  assert.equal(warnungen.length, 1, 'Rückfall nennt sich in einer Warnzeile')
  assert.match(warnungen[0], /feste Zahl/)

  // Ungeborener HEAD bei vorhandenem origin/main: Warnzeile statt Absturz (A5)
  g('update-ref', 'refs/remotes/origin/main', main)
  g('checkout', '-q', '--orphan', 'waise')
  assert.equal(basis(quelle), null)
  assert.equal(warnungen.length, 2)
  assert.match(warnungen[1], /HEAD ohne Commit/)

  // Kaputtes Repo ist ein Fehler, kein Rückfall
  assert.throws(() => basis(join(ordner, 'gibt-es-nicht')))

  // Inhalte aus dem Commit: mehrere Dateien (Mehrbyte in der ersten), Umlaut-Pfad, Filter, fehlende Datei
  const liste = dateienAusCommit(quelle, main, ['tools'], (p) => /\.(mjs|ts)$/.test(p) && !p.endsWith('.d.ts'))
  assert.deepEqual(liste.sort(), ['tools/a.mjs', 'tools/b.mjs', 'tools/ü-umlaut.mjs'], 'Umlaut-Pfad unquotiert, .md und .d.ts gefiltert')
  const lies = liesAusCommit(quelle, main, liste)
  assert.equal(lies('tools/a.mjs'), 'const ä = "日本語"\n')
  assert.equal(lies('tools/b.mjs'), 'const b = "ß€"\n')
  assert.equal(lies('tools/ü-umlaut.mjs'), 'const zwei = 2\n')
  assert.throws(() => liesAusCommit(quelle, main, ['tools/a.mjs', 'tools/fehlt.mjs']), /nicht lesbar/)
  console.log('umfang-basis-git: ok')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
