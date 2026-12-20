/**
 * Fracht der Zug-Fahrt in der Datenbilanz (tools/pr-datenbilanz-fracht.mjs, 05.12.2026): echtes git im Wegwerf-Repo, `gh` als Attrappe im PATH (kein Netz).
 * Fälle: (1) Fahrt, Fracht-PR nennt die Kennung → erklärt, Quelle „PR <Nr>“; (2) kein Fracht-PR nennt sie → rot; (3) Nicht-Fahrt-PR liest keine Fracht;
 * (4) Kommentar eines nicht vertrauten Autors zählt nicht, der des PR-Autors schon; dazu nicht lesbare Pfade (Kommentare, Zuordnung, Linie) und fehlende Fracht.
 * Aufruf: node tools/pr-datenbilanz-fracht.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { frachtZeilen, istFahrt } from './pr-datenbilanz-fracht.mjs'

const skript = join(dirname(fileURLToPath(import.meta.url)), 'pr-datenbilanz.mjs')
const titel = (id, extra = {}) => ({ id, slug: `titel-${id}`, titleRomaji: `Romaji ${id}`, streams: [], watchLinks: [{ name: 'Amazon', url: `https://a/${id}`, kind: 'buy' }], dubConfidence: 'high', ...extra })
const wurzel = mkdtempSync(join(tmpdir(), 'datenbilanz-fracht-'))
const bin = join(wurzel, '..', `${wurzel.split(/[\\/]/).pop()}-bin`)
const git = (...a) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const schreibe = (pfad, inhalt) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const daten = (titles) => {
  schreibe('public/data/titles.json', titles)
  schreibe('public/data/events.json', [])
  schreibe('public/data/releases.json', [])
}
const pr = (number, body, extra = {}) => ({ number, body, user: { login: 'autor' }, base: { ref: 'zug' }, merged_at: '2026-12-05T10:00:00Z', ...extra })

/** Fahrt-Lauf mit Attrappe. `welt`: { prs: {sha: pr|null}, kommentare: {nr: [..]}, fehler: 'kommentare:7002'|'zuordnung'|'' }. */
function lauf(welt, { kopfRef = 'zug-fahrt', kopfSha = git('rev-parse', 'HEAD'), basis, repo = 'o/r', flags = [] } = {}) {
  const protokoll = join(wurzel, 'gh-protokoll.jsonl')
  rmSync(protokoll, { force: true })
  schreibe('welt.json', welt)
  schreibe('ereignis.json', { pull_request: { number: 9, body: 'Sammelfahrt des Zugs, wird von zug-fahrt.yml verwaltet.', user: { login: 'bot' }, head: { ref: kopfRef, sha: kopfSha } } })
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, GH_PROTOKOLL: protokoll, GH_WELT: join(wurzel, 'welt.json'), GITHUB_REPOSITORY: repo, GITHUB_STEP_SUMMARY: '' }
  const r = spawnSync(process.execPath, [skript, '--basis-ref', basis, '--ereignis', join(wurzel, 'ereignis.json'), ...flags], { cwd: wurzel, encoding: 'utf8', env, timeout: 120000 })
  const aufrufe = existsSync(protokoll) ? readFileSync(protokoll, 'utf8').trim().split('\n').filter(Boolean).map((z) => JSON.parse(z)) : []
  return { status: r.status, aus: r.stdout + r.stderr, aufrufe }
}

try {
  mkdirSync(bin, { recursive: true })
  const gh = join(bin, 'gh')
  writeFileSync(gh, `#!/usr/bin/env node
const fs = require('node:fs')
fs.appendFileSync(process.env.GH_PROTOKOLL, JSON.stringify(process.argv.slice(2)) + '\\n')
const welt = JSON.parse(fs.readFileSync(process.env.GH_WELT, 'utf8'))
const pfad = process.argv.find((a) => a.startsWith('repos/')) || ''
const commit = /commits\\/([0-9a-f]+)\\/pulls/.exec(pfad)
const kommentar = /issues\\/(\\d+)\\/comments/.exec(pfad)
if (commit) {
  if (welt.fehler === 'zuordnung') { process.stderr.write('boom zuordnung\\n'); process.exit(1) }
  process.stdout.write(JSON.stringify((welt.prs[commit[1]] ? [{ ...welt.prs[commit[1]], merge_commit_sha: commit[1] }] : [])))
} else if (kommentar) {
  if (welt.fehler === 'kommentare:' + kommentar[1]) { process.stderr.write('boom kommentare\\n'); process.exit(1) }
  process.stdout.write(JSON.stringify([welt.kommentare[kommentar[1]] || []]))
} else process.stdout.write('[[]]')
`)
  chmodSync(gh, 0o755)

  git('init', '-q')
  schreibe('.gitignore', 'welt.json\nereignis.json\ngh-protokoll.jsonl\n')
  daten([titel(900001), titel(900002)])
  // Bau der Basis (--basis-bau): kennt den Verlust von Titel 2 schon, der committete Stand der Basis noch nicht
  schreibe('package.json', { name: 'w', scripts: { 'data:build': 'node bau.cjs' } })
  schreibe('bau.cjs', `const fs = require('node:fs')
fs.mkdirSync('public/data', { recursive: true })
fs.writeFileSync('public/data/titles.json', fs.readFileSync('bau-ausgabe.json'))
fs.writeFileSync('public/data/events.json', '[]')
fs.writeFileSync('public/data/releases.json', '[]')
`)
  schreibe('bau-ausgabe.json', [titel(900001), titel(900002, { watchLinks: [] })])
  git('add', '-A')
  git('commit', '-m', 'basis')
  const basis = git('rev-parse', 'HEAD')
  git('update-ref', 'refs/remotes/origin/main', basis)
  // Zug-Linie: PR 7001 nimmt Titel 1 den Händler-Weg, PR 7002 Titel 2 (erste Elternlinie, je ein Commit)
  daten([titel(900001, { watchLinks: [] }), titel(900002)])
  git('add', '-A')
  git('commit', '-m', 'Merge pull request #7001')
  const a = git('rev-parse', 'HEAD')
  daten([titel(900001, { watchLinks: [] }), titel(900002, { watchLinks: [] })])
  git('add', '-A')
  git('commit', '-m', 'Merge pull request #7002')
  const b = git('rev-parse', 'HEAD')
  const beide = { [a]: pr(7001, 'Kennungen: 900001'), [b]: pr(7002, 'Kennungen: 900002') }
  const opt = { basis }

  // 1. Fracht-PR nennen die Kennungen → grün, Quelle „PR 7001/7002“, Fracht im Bericht
  const eins = lauf({ prs: beide, kommentare: {} }, opt)
  assert.equal(eins.status, 0, eins.aus)
  assert.ok(eins.aus.includes('PR 7001') && eins.aus.includes('PR 7002'), eins.aus)
  assert.ok(eins.aus.includes('Fahrt: Erklärungen aus 2 Fracht-PRs gelesen (#7001, #7002)'), eins.aus)
  assert.ok(!eins.aus.includes('::warning::'), eins.aus)

  // 2. Kein Fracht-PR nennt Titel 2 (Zusammenspiel) → rot, Titel 1 bleibt erklärt
  const zwei = lauf({ prs: { [a]: pr(7001, 'Kennungen: 900001'), [b]: pr(7002, 'nichts Passendes') }, kommentare: {} }, opt)
  assert.equal(zwei.status, 1, zwei.aus)
  assert.ok(zwei.aus.includes('unerklärt 1') && zwei.aus.includes('PR 7001'), zwei.aus)

  // 3. Nicht-Fahrt-PR liest keine Fracht: rot, kein Abruf der Zuordnung
  const drei = lauf({ prs: beide, kommentare: {} }, { ...opt, kopfRef: 'fix/anderes' })
  assert.equal(drei.status, 1, drei.aus)
  assert.ok(drei.aus.includes('unerklärt 2') && !drei.aus.includes('Fracht'), drei.aus)
  assert.ok(!drei.aufrufe.some((x) => x.join(' ').includes('/pulls')), 'kein Zuordnungsabruf')

  // 4. Kommentare der Fracht: nicht vertrauter Autor zählt nicht; Autor des Fracht-PR und Berechtigte zählen
  const fremd = { id: 1, body: 'Kennungen: 900002', user: { login: 'fremder' }, author_association: 'NONE' }
  const vier = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'nichts') }, kommentare: { 7002: [fremd] } }, opt)
  assert.equal(vier.status, 1, vier.aus)
  const autor = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'nichts') }, kommentare: { 7002: [{ ...fremd, user: { login: 'autor' } }] } }, opt)
  assert.equal(autor.status, 0, autor.aus)
  assert.ok(autor.aus.includes('PR 7002'), autor.aus)
  const berechtigt = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'nichts') }, kommentare: { 7002: [{ ...fremd, author_association: 'MEMBER' }] } }, opt)
  assert.equal(berechtigt.status, 0, berechtigt.aus)
  const marke = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'nichts') }, kommentare: { 7002: [{ id: 2, body: `<!-- pr-datenbilanz -->\nKennungen: 900002`, user: { login: 'autor' } }] } }, opt)
  assert.equal(marke.status, 1, 'Bilanz-Kommentar des Fracht-PR zählt nie')

  // 5. Nicht lesbare Pfade werden gezählt und gemeldet, nie still übergangen
  const kfehler = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'Kennungen: 900002') }, kommentare: {}, fehler: 'kommentare:7002' }, opt)
  assert.equal(kfehler.status, 0, 'Beschreibung zählt weiter')
  assert.ok(kfehler.aus.includes('::warning::Fracht der Fahrt nicht vollständig gelesen: PR 7002: Kommentare nicht lesbar') && kfehler.aus.includes('nicht lesbar 1'), kfehler.aus)
  const zfehler = lauf({ prs: beide, kommentare: {}, fehler: 'zuordnung' }, opt)
  assert.equal(zfehler.status, 1, zfehler.aus)
  assert.ok(zfehler.aus.includes('nicht lesbar 2') && zfehler.aus.includes('::warning::Fracht der Fahrt nicht vollständig gelesen: Commit'), zfehler.aus)
  const lfehler = lauf({ prs: beide, kommentare: {} }, { ...opt, kopfSha: '0123456789abcdef0123456789abcdef01234567' })
  assert.equal(lfehler.status, 1, lfehler.aus)
  assert.ok(lfehler.aus.includes('::warning::Fracht der Fahrt nicht vollständig gelesen: Linie origin/main..'), lfehler.aus)

  // 5b. Nachtrag mit alter Zahl im Kommentar (Zug-Halt 20.12.2026): die Beschreibung gilt, der Kommentar zählt für dieselbe Art nicht mit
  const alt = { id: 4, body: 'Nachtrag, alte Zeile:\nBilanz: 2 Titel verlieren Händler-Weg', user: { login: 'autor' } }
  const sammelNeu = lauf({ prs: { [a]: pr(7001, 'Bilanz: 2 Titel verlieren Händler-Weg'), [b]: pr(7002, 'nichts') }, kommentare: { 7001: [alt] } }, opt)
  assert.equal(sammelNeu.status, 0, sammelNeu.aus)

  // 6. Fehlt die Fracht ganz (kein Commit gehört zu einem Zug-PR): nur der eigene Text, im Bericht „ohne PR 2“
  const keine = lauf({ prs: {}, kommentare: {} }, opt)
  assert.equal(keine.status, 1, keine.aus)
  assert.ok(keine.aus.includes('aus 0 Fracht-PRs gelesen (keine)') && keine.aus.includes('ohne PR 2') && keine.aus.includes('nicht lesbar 0'), keine.aus)
  // PR mit anderer Basis oder ohne merged_at ist keine Fracht
  const fremdBasis = lauf({ prs: { [a]: pr(7001, 'Kennungen: 900001', { base: { ref: 'main' } }), [b]: pr(7002, 'Kennungen: 900002', { merged_at: null }) }, kommentare: {} }, opt)
  assert.equal(fremdBasis.status, 1, fremdBasis.aus)

  assert.ok(kfehler.aus.includes('⚠ Fracht nicht vollständig gelesen: PR 7002'), 'auch im Bericht')

  // 6b. Fahrt ohne Kopf-Sha oder ohne Repo: nur der eigene Text, kein Zuordnungsabruf, kein Fracht-Abschnitt
  const ohneSha = lauf({ prs: beide, kommentare: {} }, { ...opt, kopfSha: null })
  assert.equal(ohneSha.status, 1, ohneSha.aus)
  assert.ok(!ohneSha.aus.includes('Fracht') && !ohneSha.aufrufe.some((x) => x.join(' ').includes('/pulls')), ohneSha.aus)
  const ohneRepo = lauf({ prs: beide, kommentare: {} }, { ...opt, repo: '' })
  assert.equal(ohneRepo.status, 1, ohneRepo.aus)
  assert.ok(!ohneRepo.aus.includes('Fracht') && !ohneRepo.aufrufe.some((x) => x.join(' ').includes('/pulls')), ohneRepo.aus)

  // 6c. Gegenprobe mit gebauter Basis: der Bau kennt den Verlust von Titel 2 schon; Titel 1 bleibt nur durch PR 7001 erklärt
  const bau = lauf({ prs: { [a]: beide[a], [b]: pr(7002, 'nichts') }, kommentare: {} }, { ...opt, flags: ['--basis-bau'] })
  assert.equal(bau.status, 0, bau.aus)
  assert.ok(bau.aus.includes('frischer Bau der Basis') && bau.aus.includes('PR 7001'), bau.aus)

  // 6d. Ein PR mit zwei Commits in der Linie zählt einmal; ein Merge von main zählt als Merge von main, nicht als Commit ohne PR
  schreibe('doppelt.txt', 'x')
  git('add', '-A')
  git('commit', '-m', 'zweiter Commit von PR 7002')
  const d = git('rev-parse', 'HEAD')
  const doppelt = lauf({ prs: { ...beide, [d]: pr(7002, 'Kennungen: 900002') }, kommentare: {} }, opt)
  assert.equal(doppelt.status, 0, doppelt.aus)
  assert.ok(doppelt.aus.includes('aus 2 Fracht-PRs gelesen (#7001, #7002)'), doppelt.aus)
  git('checkout', '-q', '-b', 'main-seite', basis)
  schreibe('main.txt', 'm')
  git('add', '-A')
  git('commit', '-m', 'main weiter')
  git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'))
  git('checkout', '-q', '-')
  git('merge', '--no-ff', '-m', 'Nachzug', 'main-seite')
  const mitMain = lauf({ prs: { ...beide, [d]: pr(7002, 'Kennungen: 900002') }, kommentare: {} }, opt)
  assert.equal(mitMain.status, 0, mitMain.aus)
  assert.ok(mitMain.aus.includes('Merges von main 1') && mitMain.aus.includes('ohne PR 0'), mitMain.aus)

  // 7. Hilfen: Zweigname und Berichtszeilen
  assert.equal(istFahrt('zug-fahrt'), true)
  assert.equal(istFahrt('zug'), false)
  assert.equal(istFahrt(undefined), false)
  assert.deepEqual(frachtZeilen(null), [])
  assert.equal(frachtZeilen({ prs: [], ohnePr: 0, mainMerges: 0, unlesbar: [] }).length, 1)
  assert.equal(frachtZeilen({ prs: [], ohnePr: 0, mainMerges: 0, unlesbar: ['x', 'y'] }).length, 3, 'je nicht lesbarem Pfad eine Zeile')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(bin, { recursive: true, force: true })
}

console.log('pr-datenbilanz-fracht.test.mjs: ok')
