/** Tests für tools/news-historie-hand.mjs: Regel, Kettenlauf als Prozess gegen echtes git, Verdrahtung in Vorprüfung und Kette. Aufruf: node tools/news-historie-hand.test.mjs */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mitLimit, spawnMitLimit } from './kind-mit-limit.mjs'
import { newsHistorieRot } from './news-historie-hand.mjs'
import { vorpruefe } from './pr-vorpruefung.mjs'

const HISTORIE = ['data', 'news-historie.json'].join('/')
const HAND = ['data', 'news-altbestand-hand.json'].join('/')
const SKRIPT = fileURLToPath(new URL('./news-historie-hand.mjs', import.meta.url))
const rot = (extra) => newsHistorieRot({ dateien: ['tools/a.mjs', HISTORIE, 'tools/b.mjs'], zweig: 'data/sprache', text: 'Text', ...extra })

// Regel
assert.equal(rot().length, 1)
assert.ok(rot()[0].startsWith(`${HISTORIE} von Hand geändert`) && rot()[0].includes(HAND) && rot()[0].includes('„News-Historie von Hand: <Grund>“'), rot()[0])
assert.deepEqual(rot({ dateien: ['tools/a.mjs', HAND, `${HISTORIE}.bak`] }), [])
for (const zweig of ['daten/bestand', 'zug-fahrt', 'zug-probe']) assert.deepEqual(rot({ zweig }), [], zweig)
for (const zweig of ['fix/daten/x', 'data/news', 'zug-fahrt-2', 'fix/zug-fahrt', 'zug-probe-neu']) assert.equal(rot({ zweig }).length, 1, zweig)
for (const text of ['a\nNews-Historie von Hand: zurück auf die Merge-Basis\nb', '- News-Historie von Hand: Felder einmalig umgestellt']) assert.deepEqual(rot({ text }), [], text)
for (const text of ['News-Historie von Hand:', 'News-Historie von Hand: kurz', 'News-Historie von Hand:\nzehn Zeichen in der nächsten Zeile', 'ohne News-Historie von Hand: das steht mitten im Satz']) assert.equal(rot({ text }).length, 1, text)

// Einreichen: die Vorprüfung ruft die Regel mit Dateien, Zweig und Text des PR.
const vor = (zweig, text) => vorpruefe({ dateien: [HISTORIE], neu: [], text, zweig, existiert: () => true, lies: () => null }).rot.filter((r) => r.includes('von Hand geändert'))
assert.equal(vor('fix/x', `${HISTORIE} geändert`).length, 1)
assert.equal(vor('daten/x', `${HISTORIE} geändert`).length, 0)
assert.equal(vor('fix/x', `${HISTORIE}\nNews-Historie von Hand: zurück auf die Basis`).length, 0)

// Kette: steht in der Liste und urteilt am Merge-Commit des PR-Ereignisses.
assert.ok(readFileSync(new URL('./check-logic-liste.txt', import.meta.url), 'utf8').split('\n').includes('tools/news-historie-hand.mjs'), 'in tools/check-logic-liste.txt')
const repo = mkdtempSync(path.join(os.tmpdir(), 'news-historie-hand-'))
try {
  const git = (...a) => mitLimit('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: repo, encoding: 'utf8', stdio: 'pipe' })
  const schreibe = (datei, inhalt) => {
    mkdirSync(path.dirname(path.join(repo, datei)), { recursive: true })
    writeFileSync(path.join(repo, datei), inhalt)
    git('add', datei)
    git('commit', '-q', '-m', datei)
  }
  /** Merge-Commit eines PR, der `datei` ändert, während die Basis selbst die Historie weiterschreibt (zählt nicht zum PR). */
  const merge = (zweig, datei) => {
    git('checkout', '-q', '-b', zweig, 'main')
    schreibe(datei, 'pr\n')
    git('checkout', '-q', 'main')
    schreibe(datei === HISTORIE ? 'andere.txt' : HISTORIE, `${zweig}\n`)
    git('checkout', '-q', '--detach', 'main')
    git('merge', '-q', '--no-ff', '-m', 'Merge', zweig)
  }
  const laufe = (ereignis, pr) => {
    const datei = path.join(repo, '.git', 'ereignis.json')
    writeFileSync(datei, JSON.stringify({ pull_request: pr }))
    return spawnMitLimit(process.execPath, [SKRIPT], { cwd: repo, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: ereignis, GITHUB_EVENT_PATH: datei } })
  }
  git('init', '-q', '-b', 'main')
  schreibe(HISTORIE, 'basis\n')
  merge('fix/hand', HISTORIE)
  const r = laufe('pull_request', { head: { ref: 'fix/hand' }, body: 'x' })
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.match(r.stderr, /^ {2}✖ data\/news-historie\.json von Hand geändert/m)
  const begruendet = laufe('pull_request', { head: { ref: 'fix/hand' }, body: 'News-Historie von Hand: Rückbau auf die Basis' })
  assert.equal(begruendet.status, 0, begruendet.stderr)
  assert.match(begruendet.stdout, /^ {2}✓ News-Historie von Hand: .*\(1 Dateien im Diff\)/m)
  assert.equal(laufe('pull_request', { head: { ref: 'fix/hand' }, body: null }).status, 1, 'ohne Beschreibung')
  assert.equal(laufe('pull_request', { head: { ref: 'zug-fahrt' }, body: 'x' }).status, 0, 'Fahrt')
  const lokal = laufe('push', { head: { ref: 'fix/hand' }, body: 'x' })
  assert.equal(lokal.status, 0)
  assert.match(lokal.stdout, /nur im PR-Ereignis geprüft/)
  merge('fix/anders', 'b.txt')
  assert.equal(laufe('pull_request', { head: { ref: 'fix/anders' }, body: 'x' }).status, 0, 'nur die Basis änderte die Historie')
  // Nur Committetes zählt, nicht der Arbeitsbaum.
  writeFileSync(path.join(repo, HISTORIE), 'offen\n')
  assert.equal(laufe('pull_request', { head: { ref: 'fix/anders' }, body: 'x' }).status, 0, 'nur im Arbeitsbaum')
  git('checkout', '-q', '--', HISTORIE)
  // Umbenannt zählt als geändert (ohne --no-renames nennte git nur den neuen Namen).
  git('checkout', '-q', '-b', 'fix/um', 'main')
  git('mv', HISTORIE, 'neu.json')
  git('commit', '-q', '-m', 'um')
  git('checkout', '-q', '--detach', 'main')
  git('merge', '-q', '--no-ff', '-m', 'Merge', 'fix/um')
  assert.equal(laufe('pull_request', { head: { ref: 'fix/um' }, body: 'x' }).status, 1, 'umbenannt')
} finally {
  rmSync(repo, { recursive: true, force: true })
}
console.log('news-historie-hand.test: alle Fälle grün')
