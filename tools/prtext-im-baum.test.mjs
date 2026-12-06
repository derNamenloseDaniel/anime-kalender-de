/** Tests für tools/prtext-im-baum.mjs: Auswahl der Pfade und Exit-Code gegen ein Wegwerf-Repo unter os.tmpdir(). */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { prtextPfade } from './prtext-im-baum.mjs'

const SKRIPT = resolve(import.meta.dirname, 'prtext-im-baum.mjs')

assert.deepEqual(prtextPfade(['prtext/a/bericht.md', 'README.md', 'prtext/b/pr.md']), ['prtext/a/bericht.md', 'prtext/b/pr.md'], 'beide Pfade unter prtext/, in Reihenfolge')
assert.deepEqual(prtextPfade(['docs/prtext/x.md', 'prtext-alt/x.md', 'tools/prtext.mjs', 'prtext']), [], 'Nachbarpfade zählen nicht')
assert.deepEqual(prtextPfade([]), [], 'leerer Baum')

const wurzel = mkdtempSync(join(tmpdir(), 'prtext-im-baum-'))
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', wurzel, ...a], { stdio: 'ignore', timeout: 20000 })
const schreibe = (pfad) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), 'x\n')
}
const lauf = () => spawnSync(process.execPath, [SKRIPT, '--quelle', wurzel], { encoding: 'utf8', timeout: 20000 })

try {
  git('init', '-q')
  schreibe('README.md')
  schreibe('docs/prtext/x.md')
  git('add', '.')
  git('commit', '-q', '-m', 'basis')
  const gruen = lauf()
  assert.equal(gruen.status, 0, `ohne prtext/ grün: ${gruen.stdout}${gruen.stderr}`)
  assert.match(gruen.stdout, /kein Pfad unter prtext\/ getrackt/, 'grüne Meldung')

  schreibe('prtext/a/bericht.md')
  const ungetrackt = lauf()
  assert.equal(ungetrackt.status, 0, `ungetrackte Datei zählt nicht: ${ungetrackt.stderr}`)

  git('add', '.')
  const rot = lauf()
  assert.equal(rot.status, 1, `getrackte Datei unter prtext/ rot: ${rot.stdout}`)
  assert.match(rot.stderr, /✖ prtext\/a\/bericht\.md/, 'Meldung nennt den Pfad')
  assert.match(rot.stderr, /1 Pfade unter prtext\/ im Baum/, 'Meldung nennt die Zahl')
  assert.match(rot.stderr, /Zweig prtext\/<auftrag>/, 'Meldung nennt den Zweig')
  assert.doesNotMatch(rot.stderr, /docs\/prtext/, 'Nachbarpfad nicht gemeldet')
  console.log('prtext-im-baum.test: ok (Auswahl, Nachbarpfade, grün ohne prtext/, ungetrackt grün, getrackt rot mit Pfad und Zweig)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
