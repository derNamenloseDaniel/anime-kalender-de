/**
 * Tests für tools/zug-herkunft.mjs gegen echtes git (Wegwerf-Repos unter os.tmpdir) mit einer gh-Attrappe. Je Herkunft (PR, Merge von main,
 * Revert) ein Gut-Fall und je Bedingung ein Fall, in dem nur sie entscheidet; Abruffehler ist „unlesbar“, nie „ok“ oder „fremd“.
 * Die Form der Abrufe ist kopiert aus echter Ausgabe (01.12.2026): `gh api repos/…/commits/4bae0b719e/pulls` → [{ number: 5539,
 * merge_commit_sha: "4bae0b71…", merged_at: "2026-12-01T11:14:19Z", base: { ref: "main" } }].
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gitIn } from './zug-fahrt.mjs'
import { zugHerkunft } from './zug-herkunft.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-herkunft-test-'))
let zaehler = 0

/** origin (bare) mit main, Klon auf Zweig zug. Rückgabe { git, schreibe, kopf }. */
function welt() {
  const ordner = path.join(wurzel, `w${++zaehler}`)
  mkdirSync(ordner)
  const origin = path.join(ordner, 'origin.git')
  const klon = path.join(ordner, 'klon')
  gitIn(ordner)(['init', '-q', '--bare', '-b', 'main', origin])
  gitIn(ordner)(['clone', '-q', origin, klon])
  const git = gitIn(klon)
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(['config', k, v])
  const schreibe = (datei, inhalt, text) => {
    writeFileSync(path.join(klon, datei), inhalt)
    git(['add', datei])
    git(['commit', '-q', '-m', text])
    return git(['rev-parse', 'HEAD']).trim()
  }
  schreibe('a.txt', 'a\n', 'Anfang')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'zug'])
  const kopf = () => git(['rev-parse', 'HEAD']).trim()
  return { git, schreibe, kopf }
}
/** main auf origin um einen Commit weiter, dann zurück auf zug; origin/main lokal aktuell. */
function mainWeiter(w, datei = 'm.txt') {
  w.git(['checkout', '-q', 'main'])
  w.schreibe(datei, 'm\n', 'chore(data): Bestand')
  w.git(['push', '-q', 'origin', 'main'])
  w.git(['checkout', '-q', 'zug'])
  w.git(['fetch', '-q', 'origin'])
}

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const zeit = (min) => new Date(Date.parse('2026-12-01T10:00:00Z') + min * 60000).toISOString()
const urteil = (art) => ({ author: { login: 'github-actions' }, createdAt: zeit(5), body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **${art}**\n\nText` })
const GRUEN = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: zeit(0) }]
const ROT = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'FAILURE', completedAt: zeit(0) }]
const PR_GUT = { isDraft: false, headRefOid: KOPF, statusCheckRollup: GRUEN, comments: [urteil('ok')] }
const gemergt = (sha, nr, basis = 'zug') => [{ number: nr, merge_commit_sha: sha, merged_at: '2026-12-01T09:00:00Z', base: { ref: basis } }]

/** gh-Attrappe: `pulls[sha]` (Standard []), `prs[nr]` (Standard PR_GUT), jeder Aufruf in `aufrufe`; Unbekanntes wirft. */
function fakeGh({ pulls = {}, prs = {}, wirft = null } = {}) {
  const aufrufe = []
  const gh = (args) => {
    aufrufe.push(args.join(' '))
    if (wirft) throw Object.assign(new Error('x'), { stderr: wirft })
    const pfad = args[0] === 'api' ? args[1] : ''
    const m = /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})(\/pulls)?$/.exec(pfad)
    if (m && m[2]) return JSON.stringify(pulls[m[1]] ?? [])
    if (m && m[1] === KOPF) return `${zeit(-60)}\n`
    if (args[0] === 'pr' && args[1] === 'view') return JSON.stringify({ number: Number(args[2]), ...PR_GUT, ...prs[args[2]] })
    throw new Error(`gh-Attrappe kennt nicht: ${args.join(' ')}`)
  }
  return { gh, aufrufe }
}
const MERGE_ZEIT = Date.parse('2026-12-01T09:00:00Z')
const pruefeWelt = (w, zustand, jetzt) => zugHerkunft({ git: w.git, gh: fakeGh(zustand).gh, jetzt }, w.kopf())

console.log('PR-Merges')
{
  const w = welt()
  pruefe('Kontrolle: leere Linie → ok, 0 Commits', JSON.stringify(pruefeWelt(w)) === JSON.stringify({ art: 'ok', zahl: 0, je: { pr: 0, main: 0, revert: 0 } }))
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  const b = w.schreibe('y.txt', 'y\n', 'feat: Unter-PR (#102)')
  const pulls = { [a]: gemergt(a, 101), [b]: gemergt(b, 102) }
  pruefe('zwei gemergte PRs auf zug, grün, Prüfer ok → ok', JSON.stringify(pruefeWelt(w, { pulls })) === JSON.stringify({ art: 'ok', zahl: 2, je: { pr: 2, main: 0, revert: 0 } }))
  const nur = (aenderung, name, muster) => {
    const r = pruefeWelt(w, aenderung)
    pruefe(name, r.art === 'fremd' && r.sha === b && muster.test(r.grund), r)
  }
  nur({ pulls: { [a]: pulls[a] } }, 'zweiter Commit ohne PR (direkt gepusht) → fremd, nennt den Commit', new RegExp(`^fremder Commit ${b.slice(0, 9)} im Zug: kein gemergter PR mit Basis zug$`))
  nur({ pulls: { ...pulls, [b]: gemergt(b, 102, 'main') } }, 'PR mit Basis main → fremd', /kein gemergter PR mit Basis zug/)
  nur({ pulls: { ...pulls, [b]: [{ ...gemergt(b, 102)[0], merge_commit_sha: a }] } }, 'PR nennt anderen Merge-Commit (Rebase, Commit nur enthalten) → fremd', /kein gemergter PR mit Basis zug/)
  nur({ pulls: { ...pulls, [b]: [{ ...gemergt(b, 102)[0], merged_at: null }] } }, 'PR nicht gemergt → fremd', /kein gemergter PR mit Basis zug/)
  nur({ pulls, prs: { 102: { statusCheckRollup: ROT } } }, 'Kette des PR rot → fremd mit Grund', /PR #102: Kette rot$/)
  nur({ pulls, prs: { 102: { comments: [] } } }, 'kein Prüfer-Urteil → fremd', /PR #102: kein Urteil auf dem Kopf$/)
  nur({ pulls, prs: { 102: { comments: [urteil('aendern')] } } }, 'Prüfer: ändern → fremd', /PR #102: Prüfer: ändern$/)
  nur({ pulls, prs: { 102: { isDraft: true } } }, 'Entwurf → fremd', /PR #102: Entwurf$/)
  const OFFEN = [{ name: 'PR-Prüfkette', status: 'IN_PROGRESS', conclusion: '', completedAt: null }]
  const wartet = (name, zustand, erwartet) => {
    const r = pruefeWelt(w, zustand, MERGE_ZEIT + 10 * 60000)
    pruefe(name, erwartet(r), r)
  }
  wartet('nur „Kette offen“ → unlesbar mit PR-Nummer und Grund, kein fremd', { pulls, prs: { 102: { statusCheckRollup: OFFEN } } }, (r) => r.art === 'unlesbar' && /PR #102: Kette offen$/.test(r.grund))
  wartet('„Kette offen“ + „Prüfer: ändern“ → fremd', { pulls, prs: { 102: { statusCheckRollup: OFFEN, comments: [urteil('aendern')] } } }, (r) => r.art === 'fremd' && r.sha === b && /Kette offen, Prüfer: ändern$/.test(r.grund))
  wartet('„Kette offen“ + „kein Urteil auf dem Kopf“ → fremd', { pulls, prs: { 102: { statusCheckRollup: OFFEN, comments: [] } } }, (r) => r.art === 'fremd' && /Kette offen, kein Urteil auf dem Kopf$/.test(r.grund))
  wartet('„Kette rot“ (frisch gemergt) → fremd, wartet nicht', { pulls, prs: { 102: { statusCheckRollup: ROT } } }, (r) => r.art === 'fremd' && /PR #102: Kette rot$/.test(r.grund))
  wartet('„Kette offen“ + Entwurf → fremd', { pulls, prs: { 102: { statusCheckRollup: OFFEN, isDraft: true } } }, (r) => r.art === 'fremd')
  wartet('Commit ohne PR vor wartendem PR → fremd', { pulls: { [b]: pulls[b] }, prs: { 102: { statusCheckRollup: OFFEN } } }, (r) => r.art === 'fremd' && r.sha === a)
  wartet('wartender PR zuerst, später Commit ohne PR → fremd (Halt gewinnt)', { pulls: { [a]: pulls[a] }, prs: { 101: { statusCheckRollup: OFFEN } } }, (r) => r.art === 'fremd' && r.sha === b)
  {
    const w2 = welt()
    const c = w2.schreibe('z.txt', 'z\n', `feat: Unter-PR (#103)\n\nThis reverts commit ${'e'.repeat(40)}.`)
    const r = pruefeWelt(w2, { pulls: { [c]: gemergt(c, 103) }, prs: { 103: { statusCheckRollup: OFFEN } } }, MERGE_ZEIT + 10 * 60000)
    pruefe('wartender PR mit Revert-Zeile im Text → unlesbar (wartet), nicht fremd über den Revert-Weg', r.art === 'unlesbar' && /PR #103: Kette offen$/.test(r.grund), r)
  }
  const offen102 = { pulls, prs: { 102: { statusCheckRollup: OFFEN } } }
  const spaet = pruefeWelt(w, offen102, MERGE_ZEIT + 61 * 60000)
  pruefe('Kette bleibt offen: 61 min nach dem Merge → fremd (Halt), Grund nennt „Kette offen“', spaet.art === 'fremd' && spaet.sha === b && /PR #102: Kette offen$/.test(spaet.grund), spaet)
  pruefe('Kette offen: 59 min nach dem Merge → noch unlesbar (wartet)', pruefeWelt(w, offen102, MERGE_ZEIT + 59 * 60000).art === 'unlesbar')
  {
    const w3 = welt()
    const c = w3.schreibe('z.txt', 'z\n', 'feat: Unter-PR (#104)')
    w3.git(['revert', '--no-edit', c])
    const r = pruefeWelt(w3, { pulls: { [c]: gemergt(c, 104) }, prs: { 104: { statusCheckRollup: OFFEN } } }, MERGE_ZEIT + 10 * 60000)
    pruefe('Revert eines noch wartenden Commits → fremd (wartender Commit ist nicht angenommen)', r.art === 'fremd' && r.sha !== c && /nicht aus dem Zug/.test(r.grund), r)
  }
  const f = fakeGh({ pulls: { [a]: pulls[a], [b]: [{ number: 7, merge_commit_sha: 'f'.repeat(40), merged_at: 'x', base: { ref: 'zug' } }, ...pulls[b]] } })
  pruefe('mehrere PRs am Commit: der mit passendem merge_commit_sha zählt (nicht der erste)', zugHerkunft({ git: w.git, gh: f.gh }, w.kopf()).art === 'ok' && f.aufrufe.includes('pr view 102 --json number,isDraft,headRefOid,statusCheckRollup,comments'), f.aufrufe)
}

console.log('Merges von main')
{
  const w = welt()
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  mainWeiter(w)
  w.git(['merge', '--no-edit', '-q', '-m', "Merge branch 'main' into zug", 'origin/main'])
  const merge = w.kopf()
  const f = fakeGh({ pulls: { [a]: gemergt(a, 101) } })
  const r = zugHerkunft({ git: w.git, gh: f.gh }, merge)
  pruefe('Nachzug-Merge von main → ok als main, ohne Abruf für den Merge', r.art === 'ok' && r.je.main === 1 && r.je.pr === 1 && !f.aufrufe.some((x) => x.includes(merge)), { r, a: f.aufrufe })
  const marke = w.git(['commit-tree', 'HEAD^{tree}', '-p', 'HEAD', '-p', 'origin/main', '-m', 'Fahrt']).trim()
  pruefe('Marke der Fahrt (main steckt schon drin, Baum gleich) → ok', zugHerkunft({ git: w.git, gh: f.gh }, marke).art === 'ok')
  writeFileSync(path.join(w.git(['rev-parse', '--show-toplevel']).trim(), 'boes.txt'), 'b\n')
  w.git(['add', 'boes.txt'])
  w.git(['commit', '-q', '--amend', '--no-edit'])
  const boes = zugHerkunft({ git: w.git, gh: fakeGh({ pulls: { [a]: gemergt(a, 101) } }).gh }, w.kopf())
  pruefe('Merge von main mit zusätzlicher Datei (Baum ≠ merge-tree) → fremd', boes.art === 'fremd' && boes.sha === w.kopf() && /Merge von main mit anderem Baum als git merge-tree/.test(boes.grund), boes)
}
{
  const w = welt()
  const a = w.schreibe('k.txt', 'zug\n', 'feat: Unter-PR (#101)')
  mainWeiter(w, 'k.txt')
  w.git(['merge', '-q', '-s', 'ours', '--no-edit', '-m', "Merge branch 'main' into zug", 'origin/main'])
  const r = zugHerkunft({ git: w.git, gh: fakeGh({ pulls: { [a]: gemergt(a, 101) } }).gh }, w.kopf())
  pruefe('Merge von main mit Konflikt (merge-tree baut keinen Baum) → fremd mit Grund', r.art === 'fremd' && r.sha === w.kopf() && /\(kein sauberer Merge: /.test(r.grund), r)
}
{
  const w = welt()
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  w.git(['checkout', '-q', '-b', 'seite', 'origin/main'])
  w.schreibe('s.txt', 's\n', 'fremde Seite')
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '--no-edit', '-q', '-m', 'Merge pull request #105 from x/y', 'seite'])
  const m = w.kopf()
  const pulls = { [a]: gemergt(a, 101) }
  const ohne = pruefeWelt(w, { pulls })
  pruefe('Merge eines Zweigs außerhalb von main ohne PR → fremd (nicht als Merge von main durchgewinkt)', ohne.art === 'fremd' && ohne.sha === m, ohne)
  pruefe('derselbe Merge als gemergter PR #105 auf zug → ok', pruefeWelt(w, { pulls: { ...pulls, [m]: gemergt(m, 105) } }).je?.pr === 2)
  w.git(['revert', '--no-edit', '-m', '1', m])
  const rueck = pruefeWelt(w, { pulls: { ...pulls, [m]: gemergt(m, 105) } })
  pruefe('Revert -m 1 des Merge-PR #105 → ok als revert', rueck.art === 'ok' && rueck.je.revert === 1, rueck)
}

console.log('Reverts')
{
  const w = welt()
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  const b = w.schreibe('y.txt', 'y\n', 'feat: Unter-PR (#102)')
  w.git(['revert', '--no-edit', a])
  const pulls = { [a]: gemergt(a, 101), [b]: gemergt(b, 102) }
  const f = fakeGh({ pulls })
  const r = zugHerkunft({ git: w.git, gh: f.gh }, w.kopf())
  pruefe('Revert von #101 (angenommen) → ok als revert; der Revert wird erst als PR gefragt (kein PR), dann angenommen', r.art === 'ok' && r.je.revert === 1 && r.je.pr === 2 && f.aufrufe.some((x) => x.includes(`commits/${w.kopf()}/pulls`)) && !f.aufrufe.some((x) => x.startsWith('pr view') && x.includes(w.kopf())), { r, a: f.aufrufe })
  w.git(['checkout', '-q', 'HEAD~1'])
  w.schreibe('x.txt', 'anders\n', `Revert "feat: Unter-PR (#101)"\n\nThis reverts commit ${a}.`)
  const falsch = pruefeWelt(w, { pulls })
  pruefe('Revert-Text mit anderem Baum als git revert → fremd', falsch.art === 'fremd' && /Revert von [0-9a-f]{9} mit anderem Baum als git revert/.test(falsch.grund), falsch)
  const start = w.git(['rev-parse', 'origin/main']).trim()
  w.git(['checkout', '-q', b])
  w.schreibe('z.txt', 'z\n', `Revert "Anfang"\n\nThis reverts commit ${start}.`)
  const fremdZiel = pruefeWelt(w, { pulls })
  pruefe('Revert eines Commits, der nicht aus dem Zug stammt (main) → fremd', fremdZiel.art === 'fremd' && new RegExp(`Revert von ${start.slice(0, 9)}, das nicht aus dem Zug stammt`).test(fremdZiel.grund), fremdZiel)
}

console.log('Revert-Zeile im Text eines gemergten PR (Squash-Form von PR 5989, 7be8501a7)')
{
  const w = welt()
  const start = w.git(['rev-parse', 'origin/main']).trim()
  const text = `fix: Unter-PR (#103)\n\n* fix: erster Commit\n\nRevert "Anfang"\n\nThis reverts commit ${start}.`
  const s = w.schreibe('s.txt', 's\n', text)
  const pulls = { [s]: gemergt(s, 103) }
  const gut = pruefeWelt(w, { pulls })
  pruefe('Squash mit Revert-Zeile, gemergter zug-PR, grün, Prüfer ok → pr (nicht als Revert fremd)', JSON.stringify(gut) === JSON.stringify({ art: 'ok', zahl: 1, je: { pr: 1, main: 0, revert: 0 } }), gut)
  const ohne = pruefeWelt(w, {})
  pruefe('gleicher Text ohne PR → fremd, Grund aus der Revert-Prüfung', ohne.art === 'fremd' && ohne.sha === s && new RegExp(`Revert von ${start.slice(0, 9)}, das nicht aus dem Zug stammt`).test(ohne.grund), ohne)
  const rot = pruefeWelt(w, { pulls, prs: { 103: { statusCheckRollup: ROT } } })
  pruefe('PR mit Revert-Zeile, aber Kette rot → fremd', rot.art === 'fremd' && rot.sha === s, rot)
  const keinUrteil = pruefeWelt(w, { pulls, prs: { 103: { comments: [] } } })
  pruefe('PR mit Revert-Zeile, aber ohne Prüfer-Urteil → fremd', keinUrteil.art === 'fremd' && keinUrteil.sha === s, keinUrteil)
  const aendern = pruefeWelt(w, { pulls, prs: { 103: { comments: [urteil('aendern')] } } })
  pruefe('PR mit Revert-Zeile, aber Prüfer: ändern → fremd', aendern.art === 'fremd' && aendern.sha === s, aendern)
  const unlesbar = pruefeWelt(w, { wirft: 'HTTP 502: Bad Gateway\nmehr' })
  pruefe('Revert-Zeile im Text, gh unlesbar → unlesbar (weder Halt noch Durchfall in die Revert-Prüfung)', unlesbar.art === 'unlesbar' && /Bad Gateway/.test(unlesbar.grund), unlesbar)
}
{
  const w = welt()
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  w.git(['revert', '--no-edit', a])
  const r = pruefeWelt(w, { pulls: { [a]: gemergt(a, 101) } })
  pruefe('echter Revert eines angenommenen Commits ohne PR → ok als revert (Kontrolle zum Squash-Fall)', r.art === 'ok' && r.je.revert === 1 && r.je.pr === 1, r)
  const u = pruefeWelt(w, { pulls: { [a]: gemergt(a, 101) }, wirft: 'HTTP 502: Bad Gateway' })
  pruefe('echter Revert, gh unlesbar → unlesbar (keine Fahrt)', u.art === 'unlesbar', u)
}

console.log('Abruffehler')
{
  const w = welt()
  const a = w.schreibe('x.txt', 'x\n', 'feat: Unter-PR (#101)')
  const r = pruefeWelt(w, { wirft: 'HTTP 502: Bad Gateway\nmehr' })
  pruefe('gh wirft → unlesbar mit erster Zeile, nicht fremd', JSON.stringify(r) === JSON.stringify({ art: 'unlesbar', grund: 'Herkunft nicht lesbar: HTTP 502: Bad Gateway' }), r)
  const g = (a) => {
    if (a[0] === 'rev-list') throw Object.assign(new Error('x'), { stderr: "fatal: bad revision 'origin/main..x'" })
    return w.git(a)
  }
  pruefe('git rev-list wirft → unlesbar', zugHerkunft({ git: g, gh: fakeGh().gh }, 'x').art === 'unlesbar')
  const h = (a) => {
    if (a[0] === 'merge-base') throw Object.assign(new Error('x'), { status: 128, stderr: 'fatal: Not a valid commit name' })
    return w.git(a)
  }
  mainWeiter(w)
  w.git(['merge', '--no-edit', '-q', '-m', 'M', 'origin/main'])
  const pulls = { [a]: gemergt(a, 101) }
  pruefe('Kontrolle: ohne Fehler ist dieselbe Linie ok', zugHerkunft({ git: w.git, gh: fakeGh({ pulls }).gh }, w.kopf()).art === 'ok')
  const r128 = zugHerkunft({ git: h, gh: fakeGh({ pulls }).gh }, w.kopf())
  pruefe('merge-base mit Exit 128 (kein Nein) → unlesbar, nicht „kein Merge von main“', r128.art === 'unlesbar', r128)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-herkunft.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-herkunft.test: alle Fälle grün')
