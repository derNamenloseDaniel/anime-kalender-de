/** Test zur Git-Seite von tools/umfang-basis.mjs im Wegwerf-Repo: Zweig, main, losgelöst, Merge-Commit ohne origin/main, Flachklon, Mehrbyte, fehlende Datei. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { basisCommit, dateienAusCommit, liesAusCommit } from './umfang-basis.mjs'

const ordner = mkdtempSync(join(tmpdir(), 'umfang-basis-'))
const g = (...args) => execFileSync('git', ['-C', ordner, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8', timeout: 30_000 }).trim()
const schreibe = (pfad, text) => {
  mkdirSync(join(ordner, pfad, '..'), { recursive: true })
  writeFileSync(join(ordner, pfad), text)
}
const warnungen = []
const warne = (t) => warnungen.push(t)
try {
  g('init', '-q', '-b', 'main')
  schreibe('tools/a.mjs', 'const ä = "日本語"\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis')
  const main = g('rev-parse', 'HEAD')
  g('update-ref', 'refs/remotes/origin/main', main)

  assert.equal(basisCommit(ordner, 'origin/main', warne), null, 'auf main: feste Zahl, ohne Warnzeile')
  g('checkout', '-q', '--detach')
  assert.equal(basisCommit(ordner, 'origin/main', warne), null, 'losgelöst auf main (Bestandsbau): feste Zahl')
  g('checkout', '-q', '-b', 'fix/x')
  assert.equal(basisCommit(ordner, 'origin/main', warne), main, 'frischer Zweig ohne Commit: Basis')
  schreibe('tools/b.mjs', 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'zweig')
  assert.equal(basisCommit(ordner, 'origin/main', warne), main, 'Zweig mit Commit: Basis = main')
  assert.deepEqual(warnungen, [], 'bis hierhin keine Warnzeile')

  // Kette: Merge-Commit, kein origin/main (flacher Checkout) → erster Elternteil
  g('checkout', '-q', '--detach', main)
  g('merge', '-q', '--no-ff', '-m', 'merge', 'fix/x')
  g('update-ref', '-d', 'refs/remotes/origin/main')
  assert.equal(basisCommit(ordner, 'origin/main', warne), main, 'Merge-Commit ohne origin/main: erster Elternteil')
  assert.deepEqual(warnungen, [])

  // Flachklon: weder origin/main noch Merge → Warnzeile, feste Zahl
  g('checkout', '-q', '--detach', 'fix/x')
  assert.equal(basisCommit(ordner, 'origin/main', warne), null)
  assert.equal(warnungen.length, 1, 'Rückfall nennt sich in einer Warnzeile')
  assert.match(warnungen[0], /feste Zahl/)

  // Kaputtes Repo ist ein Fehler, kein Rückfall
  assert.throws(() => basisCommit(join(ordner, 'gibt-es-nicht'), 'origin/main', warne))

  // Inhalte aus dem Commit: Mehrbyte unverändert, fehlende Datei wirft
  const liste = dateienAusCommit(ordner, main, ['tools'], (p) => p.endsWith('.mjs'))
  assert.deepEqual(liste, ['tools/a.mjs'])
  assert.equal(liesAusCommit(ordner, main, liste)('tools/a.mjs'), 'const ä = "日本語"\n')
  assert.throws(() => liesAusCommit(ordner, main, ['tools/fehlt.mjs']), /nicht lesbar/)
  console.log('umfang-basis-git: ok')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
