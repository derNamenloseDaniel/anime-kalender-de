/**
 * Test zu `tools/stapel-nachzug.mjs` (N-222): Wegwerf-Repo mit Basis-PR-Zweig (zwei Commits), gestapeltem Zweig (zwei eigene Commits),
 * Squash des Basis-PR auf `zug` und einem fremden Commit danach. Je Rolle zwei Glieder:
 *  - auflösbar (zug byte-gleich zum Kopf des Basis-PR, eigener Diff in derselben Zeile): a.txt, b.txt
 *  - echter Konflikt (zug seit dem Squash weiter geändert): d.txt (Zeile 3), h.txt (Zeile 6)
 *  - ohne Konflikt: e.txt (nur eigen), g.txt (neu, eigen)
 * `gh` ist die Attrappe aus `tools/gh-attrappe.mjs`. Aufruf: `node tools/stapel-nachzug.test.mjs`.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { legeGhAttrappe } from './gh-attrappe.mjs'
import { formatiere, klassifiziere, leseArgumente, markerZeile, mergeTreeKonflikte } from './stapel-nachzug.mjs'

const TOOLS = dirname(fileURLToPath(import.meta.url))
const SKRIPT = join(TOOLS, 'stapel-nachzug.mjs')
const wurzeln = []

const git = (wurzel, ...args) => execFileSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', timeout: 60_000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
const zehn = (ersetze = {}) => Array.from({ length: 10 }, (_, i) => ersetze[i + 1] ?? `zeile ${i + 1}`).join('\n') + '\n'
const schreibe = (wurzel, datei, text) => writeFileSync(join(wurzel, datei), text)
const lies = (wurzel, datei) => readFileSync(join(wurzel, datei), 'utf8')
const eintrag = (wurzel, nachricht) => { git(wurzel, 'add', '-A'); git(wurzel, 'commit', '-m', nachricht) }

/** Baut das Repo; `fremd` = nach dem Squash ändert ein fremder Commit auf zug d.txt und h.txt. */
function baue({ fremd = true, gemergt = true, konflikte = true, anker = null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'stapel-nachzug-'))
  wurzeln.push(dir)
  const ursprung = join(dir, 'ursprung.git')
  const w = join(dir, 'arbeit')
  mkdirSync(w)
  git(dir, 'init', '--bare', '-b', 'zug', ursprung)
  git(w, 'init', '-b', 'zug')
  git(w, 'config', 'user.email', 'test@example.invalid')
  git(w, 'config', 'user.name', 'Test')
  git(w, 'config', 'commit.gpgsign', 'false')
  for (const d of ['a', 'b', 'd', 'e', 'h', 'm', 'n', 'x', 'y']) schreibe(w, `${d}.txt`, zehn())
  if (anker) {
    mkdirSync(join(w, 'tools', 'mutationen'), { recursive: true })
    schreibe(w, 'tools/mutationen/t.json', JSON.stringify(mutationsliste(anker)))
  }
  eintrag(w, 'Start')
  git(w, 'remote', 'add', 'origin', ursprung)
  git(w, 'switch', '-c', 'feat/basis')
  schreibe(w, 'a.txt', zehn({ 2: 'basis a' }))
  schreibe(w, 'd.txt', zehn({ 3: 'basis d' }))
  eintrag(w, 'Basis 1')
  schreibe(w, 'b.txt', zehn({ 8: 'basis b' }))
  schreibe(w, 'h.txt', zehn({ 6: 'basis h' }))
  schreibe(w, 'm.txt', zehn({ 2: 'basis m' }))
  schreibe(w, 'n.txt', zehn({ 3: 'basis n' }))
  schreibe(w, 'x.txt', zehn({ 4: 'basis x' }))
  schreibe(w, 'y.txt', zehn({ 6: 'basis y' }))
  eintrag(w, 'Basis 2')
  const kopf = git(w, 'rev-parse', 'HEAD').trim()
  git(w, 'switch', '-c', 'feat/stapel')
  schreibe(w, 'k.txt', 'k\n')
  eintrag(w, 'Eigen 0')
  if (konflikte) {
    schreibe(w, 'a.txt', zehn({ 2: 'eigen a' }))
    schreibe(w, 'd.txt', zehn({ 3: 'eigen d' }))
    schreibe(w, 'm.txt', zehn({ 2: 'eigen m' }))
    schreibe(w, 'x.txt', zehn({ 4: 'eigen x' }))
  }
  schreibe(w, 'e.txt', zehn({ 5: 'eigen e' }))
  eintrag(w, 'Eigen 1')
  if (konflikte) {
    schreibe(w, 'b.txt', zehn({ 8: 'eigen b' }))
    schreibe(w, 'h.txt', zehn({ 6: 'eigen h' }))
    schreibe(w, 'n.txt', zehn({ 3: 'eigen n' }))
    schreibe(w, 'y.txt', zehn({ 6: 'eigen y' }))
  }
  schreibe(w, 'g.txt', 'neu\n')
  eintrag(w, 'Eigen 2')
  git(w, 'switch', 'zug')
  git(w, 'merge', '--squash', 'feat/basis')
  if (fremd) {
    schreibe(w, 'x.txt', zehn({ 4: 'basis x', 7: 'squash x' }))
    schreibe(w, 'y.txt', zehn({ 6: 'basis y', 9: 'squash y' }))
  }
  git(w, 'add', '-A')
  git(w, 'commit', '-m', 'Basis (#5)')
  const squash = git(w, 'rev-parse', 'HEAD').trim()
  if (fremd) {
    schreibe(w, 'd.txt', zehn({ 3: 'zug d' }))
    schreibe(w, 'h.txt', zehn({ 6: 'zug h' }))
    schreibe(w, 'm.txt', zehn({ 2: 'basis m', 9: 'zug m' }))
    schreibe(w, 'n.txt', zehn({ 3: 'basis n', 10: 'zug n' }))
    eintrag(w, 'Fremd')
  }
  schreibe(w, 'k.txt', 'k\n')
  eintrag(w, 'Fremd k: gleicher Patch wie Eigen 0')
  git(w, 'push', 'origin', 'zug')
  git(w, 'fetch', 'origin')
  git(w, 'switch', 'feat/stapel')
  const antwort = join(dir, 'antwort.json')
  writeFileSync(antwort, JSON.stringify({ merged_at: gemergt ? '2026-12-12T00:00:00Z' : null, head: { sha: kopf }, merge_commit_sha: squash }))
  const gh = legeGhAttrappe(dir, { befehl: 'api repos/{owner}/{repo}/pulls/5', antwortDatei: antwort })
  return { w, kopf, squash, gh }
}

function lauf(fx, ...args) {
  const env = { ...process.env, PATH: fx.gh.PATH }
  if (env.NODE_OPTIONS) env.NODE_OPTIONS = env.NODE_OPTIONS.replace(/(?:\S*[\\/])?tools[\\/]bestand-sperre\.cjs/, join(TOOLS, 'bestand-sperre.cjs').replace(/\\/g, '/'))
  const r = spawnSync(process.execPath, [SKRIPT, ...args, '--wurzel', fx.w], { cwd: fx.cwd ?? fx.w, env, encoding: 'utf8', timeout: 120_000, windowsHide: true })
  return { code: r.status, aus: r.stdout, fehler: r.stderr }
}

/** Mutationsliste der Kulisse: zwei Mutanten, einer auf a.txt (rot: sucht den Stand des Basis-PR, den der eigene Diff ersetzt), einer auf b.txt (immer grün: sucht den eigenen Stand). */
const mutationsliste = (anker) => [
  { name: 'Mutant a', aenderungen: [{ datei: 'a.txt', suche: anker === 'rot' ? 'basis a' : 'eigen a', ersetze: 'x a' }], tests: ['node t.mjs'] },
  { name: 'Mutant b', aenderungen: [{ datei: 'b.txt', suche: 'eigen b', ersetze: 'x b' }], tests: ['node t.mjs'] },
]

const status = (w) => git(w, 'status', '--porcelain')
const unmerged = (w) => git(w, 'diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean).sort()

try {
  // reine Teile
  assert.equal(klassifiziere({ kopfBlob: 'x1', squashBlob: 'x1' }), 'auflegen')
  assert.equal(klassifiziere({ kopfBlob: 'x1', squashBlob: 'x2' }), 'konflikt')
  assert.equal(klassifiziere({ kopfBlob: '', squashBlob: '' }), 'konflikt', 'fehlende Datei ist nie byte-gleich')
  assert.equal(markerZeile('a\nb\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> z\n'), 3)
  assert.equal(markerZeile('ohne Marke\n'), 0)
  assert.deepEqual(mergeTreeKonflikte('baum123\nd.txt\nh.txt\n\nAuto-merging d.txt\n'), ['d.txt', 'h.txt'])
  assert.deepEqual(mergeTreeKonflikte('baum123\n'), [])
  assert.equal(formatiere('T:', ['x', 'y']), 'T:\n  x\n  y')
  assert.equal(formatiere('T:', []), 'T: keine')
  assert.equal(leseArgumente(['--basis-pr', '12', '--trocken']).trocken, true)
  assert.equal(leseArgumente(['--basis-pr', '12']).basisPr, '12')
  assert.match(leseArgumente(['--trocken']).fehler, /--basis-pr/)
  assert.match(leseArgumente(['--basis-pr', 'x']).fehler, /Zahl/)
  assert.match(leseArgumente(['--basis-pr', '3', '--zufall']).fehler, /unbekannt/)

  // Trockenlauf: Plan, nichts geändert
  {
    const fx = baue()
    const kopfVorher = git(fx.w, 'rev-parse', 'HEAD')
    const r = lauf(fx, '--basis-pr', '5', '--trocken')
    assert.equal(r.code, 1, r.fehler + r.aus)
    for (const d of ['a', 'b', 'd', 'h', 'm', 'n']) assert.match(r.aus, new RegExp(`${d}\\.txt: wird aufgelegt`), `${d}.txt: Squash gleich Kopf, spätere Änderung auf zug ändert nichts`)
    assert.match(r.aus, /x\.txt: bleibt Konflikt/)
    assert.match(r.aus, /y\.txt: bleibt Konflikt/)
    assert.doesNotMatch(r.aus, /e\.txt|g\.txt/, 'Dateien ohne Konflikt stehen nicht im Plan')
    assert.equal(status(fx.w), '')
    assert.equal(git(fx.w, 'rev-parse', 'HEAD'), kopfVorher)
    assert.equal(existsSync(join(fx.w, '.git', 'MERGE_HEAD')), false, 'kein Merge angefangen')
  }

  // Echter Lauf mit gemischten Rollen
  {
    const fx = baue()
    const kopfVorher = git(fx.w, 'rev-parse', 'HEAD')
    const r = lauf(fx, '--basis-pr', '5')
    assert.equal(r.code, 1, r.fehler + r.aus)
    const eigeneKurz = git(fx.w, 'rev-list', '--reverse', `${fx.kopf}..HEAD`).split('\n').filter(Boolean).slice(1).map((c) => c.slice(0, 9))
    assert.equal(eigeneKurz.length, 2)
    assert.match(r.aus, new RegExp(`Eigene Commits:\\n  ${eigeneKurz[0]}\\n  ${eigeneKurz[1]}\\n`), 'genau die zwei eigenen Commits, weder die des Basis-PR noch der mit gleichem Patch auf zug')
    assert.match(r.aus, /Eigener Diff aufgelegt:\n {2}a\.txt\n {2}b\.txt\n {2}m\.txt\n {2}n\.txt\n/, "späterer Fremdcommit an anderer Stelle der Datei stört nicht")
    assert.match(r.aus, /Konflikt bleibt:\n {2}d\.txt:3\n {2}h\.txt:6\n {2}x\.txt:4\n {2}y\.txt:6\n/)
    assert.deepEqual(unmerged(fx.w), ['d.txt', 'h.txt', 'x.txt', 'y.txt'])
    assert.equal(lies(fx.w, 'm.txt'), zehn({ 2: 'eigen m', 9: 'zug m' }), 'eigener Diff und spätere Änderung von zug beide drin')
    assert.equal(lies(fx.w, 'n.txt'), zehn({ 3: 'eigen n', 10: 'zug n' }))
    assert.equal(lies(fx.w, 'a.txt'), zehn({ 2: 'eigen a' }))
    assert.equal(lies(fx.w, 'b.txt'), zehn({ 8: 'eigen b' }))
    assert.equal(lies(fx.w, 'e.txt'), zehn({ 5: 'eigen e' }))
    assert.equal(lies(fx.w, 'g.txt'), 'neu\n')
    assert.match(lies(fx.w, 'd.txt'), /^<<<<<<< /m)
    assert.equal(git(fx.w, 'rev-parse', 'HEAD'), kopfVorher, 'kein Commit')
    assert.equal(existsSync(join(fx.w, '.git', 'MERGE_HEAD')), true, 'Merge läuft, ohne Commit')
  }

  // Alles auflösbar (kein fremder Commit): Exit 0, kein Konflikt übrig
  {
    const fx = baue({ fremd: false })
    const r = lauf(fx, '--basis-pr', '5')
    assert.equal(r.code, 0, r.fehler + r.aus)
    assert.match(r.aus, /Alles aufgelöst/)
    assert.match(r.aus, /Eigener Diff aufgelegt:\n {2}a\.txt\n {2}b\.txt\n {2}d\.txt\n {2}h\.txt\n {2}m\.txt\n {2}n\.txt\n {2}x\.txt\n {2}y\.txt\n/)
    assert.deepEqual(unmerged(fx.w), [])
    assert.equal(lies(fx.w, 'd.txt'), zehn({ 3: 'eigen d' }))
    assert.equal(lies(fx.w, 'h.txt'), zehn({ 6: 'eigen h' }))
    assert.equal(git(fx.w, 'rev-parse', '--verify', 'MERGE_HEAD').trim(), git(fx.w, 'rev-parse', 'origin/zug').trim(), 'Merge wartet auf den Commit')
    git(fx.w, 'commit', '-m', 'Nachzug')
    assert.equal(git(fx.w, 'diff', 'origin/zug', '--stat', '--', 'g.txt').includes('g.txt'), true, 'eigener Stand liegt über zug')
    // Danach ist der Stand eingemergt: zweiter Aufruf tut nichts
    const noch = lauf(fx, '--basis-pr', '5')
    assert.equal(noch.code, 0)
    assert.match(noch.aus, /nichts zu tun/)
  }

  // Alles auflösbar, trocken: Exit 0
  {
    const fx = baue({ fremd: false })
    const r = lauf(fx, '--basis-pr', '5', '--trocken')
    assert.equal(r.code, 0, r.fehler + r.aus)
    assert.match(r.aus, /d\.txt: wird aufgelegt/)
    assert.doesNotMatch(r.aus, /bleibt Konflikt/)
  }

  // Mutationsanker nach dem Auflegen: grün = Exit 0 ohne Befund; rot = Exit 1, Zeile `Mutationsanker:`, Merge bleibt stehen, nur der tote Anker gemeldet
  {
    const gruen = baue({ fremd: false, anker: 'gruen' })
    const g = lauf(gruen, '--basis-pr', '5')
    assert.equal(g.code, 0, g.fehler + g.aus)
    assert.doesNotMatch(g.aus + g.fehler, /Mutationsanker/)
    assert.match(g.aus, /Alles aufgelöst/)

    const rot = baue({ fremd: false, anker: 'rot' })
    rot.cwd = tmpdir() // Aufruf von außerhalb: --wurzel entscheidet, wo die Listen liegen
    const r = lauf(rot, '--basis-pr', '5')
    assert.equal(r.code, 1, r.fehler + r.aus)
    assert.match(r.aus, /Aufgelegt, aber Mutationsanker tot:\n {2}Mutationsanker: tools\/mutationen\/t\.json: „Mutant a“/)
    assert.doesNotMatch(r.aus, /Mutant b/, 'der grüne Anker wird nicht gemeldet')
    assert.match(r.aus, /mutationsanker\.mjs --ankern/)
    assert.doesNotMatch(r.aus, /Alles aufgelöst/)
    assert.deepEqual(unmerged(rot.w), [])
    assert.equal(lies(rot.w, 'a.txt'), zehn({ 2: 'eigen a' }), 'aufgelegt ist es trotzdem')
    assert.equal(existsSync(join(rot.w, '.git', 'MERGE_HEAD')), true, 'Merge läuft, ohne Commit')

    // Bleiben Konflikte, ist der Anker-Befund nachrangig: keine zweite Meldung
    const konflikt = baue({ anker: 'rot' })
    const k = lauf(konflikt, '--basis-pr', '5')
    assert.equal(k.code, 1)
    assert.match(k.aus, /Konflikt bleibt:/)
    assert.doesNotMatch(k.aus, /Mutationsanker/)
  }

  // Gar kein Konflikt: Merge bleibt uncommittet stehen, nichts aufzulegen
  {
    const fx = baue({ konflikte: false, fremd: false })
    const kopfVorher = git(fx.w, 'rev-parse', 'HEAD')
    const r = lauf(fx, '--basis-pr', '5')
    assert.equal(r.code, 0, r.fehler + r.aus)
    assert.match(r.aus, /Eigener Diff aufgelegt: keine/)
    assert.equal(git(fx.w, 'rev-parse', 'HEAD'), kopfVorher, 'das Werkzeug committet nie')
    assert.equal(existsSync(join(fx.w, '.git', 'MERGE_HEAD')), true)
    assert.equal(lies(fx.w, 'e.txt'), zehn({ 5: 'eigen e' }))
  }

  // Trocken mit schmutzigem Arbeitsstand geht (ändert nichts); laufender Merge wird erkannt
  {
    const fx = baue()
    schreibe(fx.w, 'e.txt', 'lokal\n')
    const t = lauf(fx, '--basis-pr', '5', '--trocken')
    assert.equal(t.code, 1, t.fehler + t.aus)
    assert.match(t.aus, /bleibt Konflikt/)
    assert.equal(lies(fx.w, 'e.txt'), 'lokal\n')
    git(fx.w, 'checkout', '--', 'e.txt')
    assert.equal(lauf(fx, '--basis-pr', '5').code, 1)
    const l = lauf(fx, '--basis-pr', '5', '--trocken')
    assert.equal(l.code, 2)
    assert.match(l.fehler, /Merge läuft schon/)
  }

  // Vorbedingungen
  {
    const offen = baue({ gemergt: false })
    const r = lauf(offen, '--basis-pr', '5')
    assert.equal(r.code, 2, 'offener PR trägt in GitHub eine Probe-Merge-Kennung, zählt aber nicht')
    assert.match(r.fehler, /nicht gemergt/)
    assert.equal(status(offen.w), '')

    const schmutz = baue()
    schreibe(schmutz.w, 'e.txt', 'lokal\n')
    const s = lauf(schmutz, '--basis-pr', '5')
    assert.equal(s.code, 2)
    assert.match(s.fehler, /nicht sauber/)
    assert.equal(lies(schmutz.w, 'e.txt'), 'lokal\n')

    const falsch = lauf(baue(), '--basis-pr', '6')
    assert.equal(falsch.code, 2, 'Attrappe kennt nur PR 5: gh scheitert, Exit 2')
    const ohne = spawnSync(process.execPath, [SKRIPT], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
    assert.equal(ohne.status, 2)
    assert.match(ohne.stderr, /--basis-pr/)
  }
  console.log('stapel-nachzug.test: ok')
} finally {
  for (const d of wurzeln) rmSync(d, { recursive: true, force: true })
}
