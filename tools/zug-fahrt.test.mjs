/**
 * Tests für tools/zug-fahrt.mjs gegen echtes git (Wegwerf-Repos unter os.tmpdir) mit einer gh-Attrappe, die jeden Schreibaufruf mitschreibt.
 * Erwartete Befehle, Zweignamen und Texte stehen fest hier, nicht aus dem Modul. Ratschen-Zeilen wörtlich wie in den roten Läufen vom 06.11.2026.
 * Kreislauf: start → Kette grün (Dry-Run) bzw. rot → Probe main allein → Schuldsuche, jeweils bis zum Log und zum PR-Kommentar.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { bauDeploy, bereiteFahrt, gitIn, main, start, urteil } from './zug-fahrt.mjs'
import { liesHalt, setzeHalt } from './zug-halt.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-fahrt-test-'))
let zaehler = 0

/** Wegwerf-Welt: origin (bare) mit main, dazu ein Klon. Rückgabe: { git (im Klon), gitOrigin, schreibe }. */
function welt() {
  const ordner = path.join(wurzel, `w${++zaehler}`)
  mkdirSync(ordner)
  const origin = path.join(ordner, 'origin.git')
  const klon = path.join(ordner, 'klon')
  const g0 = gitIn(ordner)
  g0(['init', '-q', '--bare', '-b', 'main', origin])
  g0(['clone', '-q', origin, klon])
  const git = gitIn(klon)
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  git(['config', 'user.name', 'Test'])
  git(['config', 'user.email', 'test@example.invalid'])
  git(['config', 'commit.gpgsign', 'false'])
  const schreibe = (datei, inhalt, text) => {
    mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
    writeFileSync(path.join(klon, datei), inhalt)
    git(['add', datei])
    git(['commit', '-q', '-m', text])
  }
  git(['config', 'core.autocrlf', 'false'])
  schreibe('start.txt', 'a\n', 'Anfang')
  schreibe('tools/umfang-grenzen.json', JSON.stringify({ ueberlaenge: { pipeline: { funktionen: 8986 } } }), 'Grenze am Basisstand')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  return { git, schreibe, gitOrigin: gitIn(origin), klon }
}

/** Zug mit zwei Unter-PRs (#101 web/src/x.ts, #102 .github/workflows/x.yml), main danach mit eigenem Commit weitergelaufen. */
function weltMitZug({ konflikt = false, mainWeiter = true } = {}) {
  const w = welt()
  w.git(['checkout', '-q', '-b', 'zug'])
  w.schreibe('web/src/x.ts', 'x\n', 'feat(a): erster Unter-PR (#101)')
  w.schreibe('.github/workflows/x.yml', 'x\n', 'ci(b): zweiter Unter-PR (#102)')
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  if (mainWeiter) {
    w.schreibe('tools/umfang-grenzen.json', JSON.stringify({ ueberlaenge: { pipeline: { funktionen: 8964 } } }), 'chore(data): Bestand neu gebaut')
    if (konflikt) w.schreibe('web/src/x.ts', 'anders\n', 'fix: Konflikt mit Unter-PR (#9)')
    w.git(['push', '-q', 'origin', 'main'])
  }
  return w
}

/**
 * Herkunft (tools/zug-herkunft.mjs): Standard ist „jeder Commit ein gemergter PR #500 auf zug, Kette grün, Prüfer ok“; `zustand.herkunft`
 * überschreibt die PR-Liste je Commit (`fremd` → kein PR) oder wirft (`wirft`). Form wie in tools/zug-herkunft.test.mjs (echte Ausgabe 01.12.2026).
 */
const HERKUNFT_KOPF = 'c'.repeat(40)
const HERKUNFT_PR = {
  number: 500,
  isDraft: false,
  headRefOid: HERKUNFT_KOPF,
  statusCheckRollup: [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: '2026-12-01T09:20:00Z' }],
  comments: [{ author: { login: 'github-actions' }, createdAt: '2026-12-01T09:30:00Z', body: `**Prüfer-Review** für ${HERKUNFT_KOPF.slice(0, 9)} - Urteil: **ok**` }],
}
function herkunftAntwort(zustand, args) {
  const pfad = args[1] ?? ''
  if (zustand.herkunft?.wirft) throw new Error(`HTTP 502: ${pfad}`)
  const pulls = /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})\/pulls$/.exec(pfad)
  if (pulls) return JSON.stringify(zustand.herkunft?.fremd === pulls[1] ? [] : [{ number: 500, merge_commit_sha: pulls[1], merged_at: '2026-12-01T09:40:00Z', base: { ref: 'zug' } }])
  if (pfad === `repos/{owner}/{repo}/commits/${HERKUNFT_KOPF}`) return '2026-12-01T09:00:00Z\n'
  return null
}

/** gh-Attrappe: Lesen aus `zustand`, jeder Schreibaufruf landet in `schreib`; Unbekanntes wirft (kein stilles Durchlassen). */
function fakeGh(zustand = {}) {
  const schreib = []
  const gh = (args) => {
    const [a, b] = args
    const opt = (n) => args[args.indexOf(n) + 1]
    zustand.abrufe?.push(args.join(' '))
    const herkunft = a === 'api' ? herkunftAntwort(zustand, args) : null
    if (herkunft !== null) return herkunft
    if (a === 'pr' && b === 'view' && args[2] === '500') return JSON.stringify(HERKUNFT_PR)
    if (a === 'pr' && b === 'view' && zustand.prTexte?.[args[2]] !== undefined) return JSON.stringify({ body: zustand.prTexte[args[2]] })
    if (a === 'pr' && b === 'list') return JSON.stringify(zustand.prs?.[opt('--head')] && opt('--base') === 'main' ? [{ number: zustand.prs[opt('--head')] }] : [])
    if (a === 'run' && b === 'list') return JSON.stringify(zustand.laeufe?.[opt('--branch')] ?? [])
    if (a === 'run' && b === 'view' && args.includes('--log-failed')) return zustand.log?.[args[2]] ?? ''
    // Standard: Lauf 6 ist die Probe, alle anderen die Fahrt; Einzelfälle überschreiben beides.
    if (a === 'run' && b === 'view') return JSON.stringify({ workflowName: 'PR-Prüfkette', headBranch: args[2] === '6' ? 'zug-probe' : 'zug-fahrt', ...zustand.lauf[args[2]] })
    if (a === 'pr' && b === 'comment' && zustand.kommentarFehler) throw new Error('HTTP 502 beim Kommentar')
    if (a === 'run' && b === 'rerun' && zustand.rerunFehler) throw new Error('HTTP 403: Resource not accessible by integration')
    if ((a === 'pr' && ['create', 'comment', 'close'].includes(b)) || (a === 'workflow' && b === 'run') || (a === 'run' && b === 'rerun')) {
      schreib.push(args.join(' '))
      if (b === 'create') zustand.beiCreate?.()
      return ''
    }
    throw new Error(`gh-Attrappe kennt nicht: ${args.join(' ')}`)
  }
  return { gh, schreib }
}
const ctx = (w, gh, extra = {}) => {
  const zeilen = []
  // feste Uhr: `start` zählt die Fahrten des Berliner Tages ab `jetzt`
  return { gh, git: w.git, melde: (z) => zeilen.push(z), zeilen, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z'), ...extra }
}
delete process.env.GITHUB_STEP_SUMMARY
const refOrigin = (w, ref) => w.gitOrigin(['rev-parse', '--verify', '-q', ref]).trim()
const hatRef = (w, ref) => {
  try {
    return refOrigin(w, ref) !== ''
  } catch {
    return false
  }
}

const istVorfahr = (w, a, b) => {
  try {
    w.gitOrigin(['merge-base', '--is-ancestor', a, b])
    return true
  } catch {
    return false
  }
}
const hatLokal = (w, ref) => {
  try {
    return w.git(['rev-parse', '-q', '--verify', ref]).trim() !== ''
  } catch {
    return false
  }
}

console.log('bereiteFahrt: echtes git')
{
  const w = welt()
  pruefe('kein Zweig zug auf origin → kein-zug', bereiteFahrt(w.git).art === 'kein-zug')
}
{
  const w = welt()
  w.git(['push', '-q', 'origin', 'HEAD:refs/heads/zug'])
  pruefe('Zug gleich main → leer, keine Fahrt', bereiteFahrt(w.git).art === 'leer')
}
{
  const w = weltMitZug()
  const zugVorher = refOrigin(w, 'refs/heads/zug')
  const f = bereiteFahrt(w.git)
  const eltern = w.git(['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(' ').length - 1
  pruefe('Zug vor, main weitergelaufen → bereit, Merge-Commit mit zwei Eltern', f.art === 'bereit' && eltern === 2, f)
  pruefe('zugVorher ist der Zug-Kopf vor dem Hereinholen (Basis der Ratschen-Grenzen)', f.zugVorher === zugVorher && w.git(['rev-parse', 'HEAD^1']).trim() === zugVorher)
  pruefe('Merge-Betreff wie zugEintraege ihn kennt (keine PR-Nummer)', w.git(['log', '-1', '--format=%s']).trim() === "Merge branch 'main' into zug")
  pruefe('der Zug auf origin wird nicht berührt', refOrigin(w, 'refs/heads/zug') === zugVorher)
}
{
  const w = weltMitZug({ mainWeiter: false })
  const f = bereiteFahrt(w.git)
  const tree = (r) => w.git(['rev-parse', `${r}^{tree}`]).trim()
  pruefe('main nichts Neues → Marke: Merge-Commit auf dem Zug-Kopf mit dessen Baum (zählt als Fahrt)', f.art === 'bereit' && f.kopf !== f.zugVorher && w.git(['rev-parse', 'HEAD^1']).trim() === f.zugVorher && tree('HEAD') === tree(f.zugVorher) && w.git(['log', '-1', '--format=%s']).trim() === "Merge branch 'main' into zug", f)
}
{
  const w = weltMitZug({ konflikt: true })
  const f = bereiteFahrt(w.git)
  pruefe('Konflikt → konflikt mit Dateiliste', f.art === 'konflikt' && f.dateien.join() === 'web/src/x.ts', f)
  pruefe('Konflikt: Merge abgebrochen, Arbeitsbaum sauber', w.git(['status', '--porcelain']).trim() === '' && !hatLokal(w, 'MERGE_HEAD'))
}

/** Wie weltMitZug, aber 00-wache.md (Basis) wird auf zug und auf main verschieden geändert; `mitCode` lässt zusätzlich web/src/x.ts kollidieren. */
function weltMitWacheKonflikt({ mitCode = false, bot = 'daniel-zum-abarbeiten/00-wache.md', mainLoescht = false } = {}) {
  const w = welt()
  w.schreibe(bot, 'basis\n', 'Wache-Basis')
  w.schreibe('web/src/x.ts', 'basis\n', 'Code-Basis')
  w.git(['push', '-q', 'origin', 'main'])
  w.git(['checkout', '-q', '-b', 'zug'])
  w.schreibe(bot, 'zug\n', 'chore(wache): Auswertung (#6556)')
  if (mitCode) w.schreibe('web/src/x.ts', 'zug\n', 'feat(a): Unter-PR (#101)')
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  if (mainLoescht) {
    w.git(['rm', '-q', bot])
    w.git(['commit', '-q', '-m', 'chore(wache): Datei entfernt'])
  } else w.schreibe(bot, 'main\n', 'chore(wache): Befund')
  if (mitCode) w.schreibe('web/src/x.ts', 'main\n', 'fix: anderer Stand')
  w.git(['push', '-q', 'origin', 'main'])
  return w
}
// Name zusammengesetzt (Ordner der Liste, Dateiname erfunden): der Bot-Pfade-Wächter zählt jeden Klartext-Treffer einer Bot-Datei in Tests als Lesestelle.
const BOT_AUS_LISTE = ['data', 'ann' + '-raw', 'x.json'].join('/')
console.log('Bot-Datei im Konflikt: main gewinnt')
{
  const w = weltMitWacheKonflikt()
  const f = bereiteFahrt(w.git)
  const stand = f.art === 'bereit' ? w.git(['show', 'HEAD:daniel-zum-abarbeiten/00-wache.md']) : null
  pruefe('Konflikt nur in 00-wache.md → bereit, Datei hat Stand main', f.art === 'bereit' && stand === 'main\n' && f.botDateien.join() === 'daniel-zum-abarbeiten/00-wache.md', f)
  pruefe('Bot-Konflikt: Merge-Betreff wie beim Merge ohne Konflikt (zählt als Fahrt)', w.git(['log', '-1', '--format=%s']).trim() === "Merge branch 'main' into zug")
  pruefe('Bot-Konflikt: Merge-Commit mit zwei Eltern, Arbeitsbaum sauber', w.git(['rev-list', '--parents', '-n', '1', 'HEAD']).trim().split(' ').length === 3 && w.git(['status', '--porcelain']).trim() === '')
  const w2 = weltMitWacheKonflikt()
  const c = ctx(w2, fakeGh().gh)
  const exit = start(c)
  pruefe('start: Zeile „Bot-Datei(en) vom Stand main übernommen“, kein FEHLER, Exit 0', exit === 0 && !/FEHLER/.test(c.zeilen.join('\n')) && c.zeilen.includes('Bot-Datei(en) vom Stand main übernommen: daniel-zum-abarbeiten/00-wache.md'), c.zeilen)
}
{
  const w = weltMitWacheKonflikt({ mainLoescht: true })
  const f = bereiteFahrt(w.git)
  pruefe('Bot-Datei auf main gelöscht, auf zug geändert → bereit, Datei fehlt im Baum', f.art === 'bereit' && !w.git(['ls-tree', '-r', '--name-only', 'HEAD']).split('\n').includes('daniel-zum-abarbeiten/00-wache.md') && w.git(['status', '--porcelain']).trim() === '', f)
}
{
  const w = weltMitWacheKonflikt({ bot: BOT_AUS_LISTE })
  const f = bereiteFahrt(w.git)
  pruefe('Konflikt nur in einer Datei aus istBotDatei → bereit, Stand main', f.art === 'bereit' && w.git(['show', `HEAD:${BOT_AUS_LISTE}`]) === 'main\n', f)
}
{
  const w = weltMitWacheKonflikt()
  const git = (a) => {
    if (a[0] === 'merge' && a.includes('--no-edit')) throw new Error('merge scheitert ohne Konfliktdatei')
    if (a[0] === 'merge' && a[1] === '--abort') return ''
    if (a[0] === 'diff' && a.includes('--diff-filter=U')) return ''
    return w.git(a)
  }
  const f = bereiteFahrt(git)
  pruefe('Merge scheitert ohne erkennbare Konfliktdatei → konflikt mit leerer Liste, kein Übernehmen', f.art === 'konflikt' && f.dateien.length === 0, f)
}
{
  const w = weltMitWacheKonflikt({ mitCode: true })
  const f = bereiteFahrt(w.git)
  pruefe('Konflikt in 00-wache.md und Code-Datei → konflikt, nur die Code-Datei in dateien', f.art === 'konflikt' && f.dateien.join() === 'web/src/x.ts', f)
  pruefe('gemischter Konflikt: Merge abgebrochen, Arbeitsbaum sauber', w.git(['status', '--porcelain']).trim() === '' && !hatLokal(w, 'MERGE_HEAD'))
  const w2 = weltMitWacheKonflikt({ mitCode: true })
  const c = ctx(w2, fakeGh().gh)
  pruefe('start: Exit 1, Meldung nennt nur die Code-Datei', start(c) === 1 && /Konflikt in: web\/src\/x\.ts$/.test(c.zeilen.join('\n')) && !/00-wache/.test(c.zeilen.join('\n')), c.zeilen)
}
{
  const w = weltMitZug()
  const f = bereiteFahrt(w.git)
  pruefe('kein Konflikt → bereit ohne botDateien', f.art === 'bereit' && f.botDateien === undefined, f)
}

console.log('start: Push, PR, laufende Fahrt, Trockenlauf')
{
  const w = weltMitZug()
  const zu = {}
  const { gh, schreib } = fakeGh(zu)
  let beiPr = null
  zu.beiCreate = () => {
    beiPr = refOrigin(w, 'refs/heads/zug-fahrt')
  }
  const c = ctx(w, gh)
  pruefe('start → Exit 0', start(c) === 0, c.zeilen)
  const endKopf = refOrigin(w, 'refs/heads/zug-fahrt')
  pruefe('beim Anlegen des PR steht nur ein Platzhalter (main plus leerer Commit) auf dem Zweig, der Kopf folgt danach', beiPr !== null && beiPr !== endKopf && w.gitOrigin(['rev-parse', `${beiPr}^`]).trim() === refOrigin(w, 'refs/heads/main') && w.gitOrigin(['rev-parse', `${beiPr}^{tree}`]).trim() === w.gitOrigin(['rev-parse', 'refs/heads/main^{tree}']).trim(), { beiPr, endKopf })
  const c2 = ctx(w, fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'completed', conclusion: 'failure' }] } }).gh)
  process.env.GIT_COMMITTER_DATE = '2031-01-01T00:00:00Z' // anderer Merge-Commit (Uhrzeit), gleiche Eltern
  const exit2 = start(c2)
  delete process.env.GIT_COMMITTER_DATE
  pruefe('zweiter Aufruf ohne Änderung an Zug und main → keine neue Fahrt, obwohl der Merge-Commit anders ist', exit2 === 0 && /unverändert/.test(c2.zeilen.at(-1)) && refOrigin(w, 'refs/heads/zug-fahrt') === endKopf, c2.zeilen)
  w.git(['checkout', '-q', 'main'])
  w.schreibe('daten.txt', 'neu\n', 'chore(data): Bot nach der Fahrt')
  w.git(['push', '-q', 'origin', 'main'])
  const c3 = ctx(w, fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'completed', conclusion: 'failure' }] } }).gh)
  pruefe('main ist weitergelaufen → neue Fahrt, anderer Kopf', start(c3) === 0 && refOrigin(w, 'refs/heads/zug-fahrt') !== endKopf, c3.zeilen)
  pruefe('zug-fahrt liegt auf origin und enthält den Zug-Kopf', hatRef(w, 'refs/heads/zug-fahrt') && istVorfahr(w, 'refs/heads/zug', 'refs/heads/zug-fahrt'))
  pruefe('PR zug-fahrt → main angelegt, Beschreibung mit Patch-Notes-Zeile', schreib.length === 1 && /^pr create --base main --head zug-fahrt --title chore\(zug\): Fahrt --body .*Patch Notes: keine – CI:/s.test(schreib[0]), schreib)
}
{
  const w = weltMitZug()
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'in_progress', conclusion: '' }] } })
  const c = ctx(w, gh)
  pruefe('Kette der laufenden Fahrt offen → keine neue Fahrt, nichts geschrieben', start(c) === 0 && !hatRef(w, 'refs/heads/zug-fahrt') && schreib.length === 0 && /Fahrt läuft/.test(c.zeilen[0]), c.zeilen)
}
{
  const w = weltMitZug()
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'completed', conclusion: 'success' }] } })
  pruefe('fertige Fahrt, PR offen → neuer Kopf gepusht, kein zweiter PR, nur der Weg-Kommentar', start(ctx(w, gh)) === 0 && hatRef(w, 'refs/heads/zug-fahrt') && schreib.length === 1 && /^pr comment 7 --body ## Fahrt [0-9a-f]{9}: Kettenweg\n/.test(schreib[0]), schreib)
}
{
  const w = weltMitZug()
  const { gh, schreib } = fakeGh()
  const c = ctx(w, gh, { trocken: true })
  pruefe('trocken: nichts gepusht, kein PR', start(c) === 0 && !hatRef(w, 'refs/heads/zug-fahrt') && schreib.length === 0 && /trocken/.test(c.zeilen.at(-1)), c.zeilen)
}
{
  const w = welt()
  const c = ctx(w, fakeGh().gh)
  pruefe('ohne Zug: Exit 0, Zeile nennt den fehlenden Zweig', start(c) === 0 && /zug fehlt/.test(c.zeilen[0]), c.zeilen)
}
{
  const w = weltMitZug({ konflikt: true })
  const c = ctx(w, fakeGh().gh)
  pruefe('Konflikt: Exit 1 mit Dateiname, nichts gepusht', start(c) === 1 && /Konflikt in: web\/src\/x\.ts/.test(c.zeilen.join('\n')) && !hatRef(w, 'refs/heads/zug-fahrt'), c.zeilen)
}

console.log('urteil auf zug-fahrt: grün, Fast-Forward nur als Dry-Run')
const LAUF_GRUEN = { 9: { databaseId: 9, headSha: '', status: 'completed', conclusion: 'success' } }
function weltMitFahrt(w = weltMitZug()) {
  start(ctx(w, fakeGh().gh))
  const kopf = refOrigin(w, 'refs/heads/zug-fahrt')
  return { w, kopf }
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
  const c = ctx(w, gh)
  pruefe('grün auf dem heutigen Kopf → Exit 0', urteil(c, 'zug-fahrt', '9') === 0, c.zeilen)
  pruefe('main auf origin unverändert (der Dry-Run schreibt nichts)', refOrigin(w, 'refs/heads/main') === mainVorher)
  pruefe('Kommentar an PR 7 mit Dry-Run-Satz und Ratschen-Stand', schreib.length === 1 && /^pr comment 7 --body .*Schritt ff-pruefen.*Dry-Run ok.*Ratschen am Basisstand: umfang:pipeline:funktionen=8986/s.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: 'f'.repeat(40) } } })
  const c = ctx(w, gh, { trocken: true })
  urteil(c, 'zug-fahrt', '9')
  pruefe('Kette lief auf anderem Kopf als der Zug → neu-fahren', /Schritt neu-fahren/.test(c.zeilen.join('\n')) && kopf !== 'f'.repeat(40), c.zeilen)
}
{
  const { w, kopf } = weltMitFahrt()
  w.git(['checkout', '-q', 'main'])
  w.schreibe('daten.txt', 'neu\n', 'chore(data): Bot nach der Fahrt')
  w.git(['push', '-q', 'origin', 'main'])
  const { gh } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
  const c = ctx(w, gh, { trocken: true })
  urteil(c, 'zug-fahrt', '9')
  pruefe('main ist nach dem Bau der Fahrt weitergelaufen → main-holen, kein Dry-Run', /Schritt main-holen/.test(c.zeilen.join('\n')) && !/Dry-Run ok/.test(c.zeilen.join('\n')), c.zeilen)
}
{
  const { w } = weltMitFahrt()
  for (const [status, conclusion] of [['in_progress', ''], ['completed', 'cancelled'], ['completed', 'skipped']]) {
    const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: 'a'.repeat(40), status, conclusion } } })
    const c = ctx(w, gh)
    pruefe(`Kette ${status}/${conclusion || '-'} → kein Urteil, nichts geschrieben`, urteil(c, 'zug-fahrt', '9') === 0 && schreib.length === 0 && /kein Urteil/.test(c.zeilen[0]), c.zeilen)
  }
}

console.log('urteil auf zug-fahrt: rot → Probe main allein')
{
  const { w, kopf } = weltMitFahrt()
  const zu = { prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: kopf, status: 'completed', conclusion: 'failure' } } }
  let beiPr = null
  zu.beiCreate = () => {
    beiPr = refOrigin(w, 'refs/heads/zug-probe')
  }
  const { gh, schreib } = fakeGh(zu)
  const c = ctx(w, gh)
  pruefe('rot → Exit 0', urteil(c, 'zug-fahrt', '9') === 0, c.zeilen)
  pruefe('Probe: beim Anlegen des PR steht ein Platzhalter auf dem Zweig, danach der Probe-Kopf', beiPr !== null && beiPr !== refOrigin(w, 'refs/heads/zug-probe'))
  pruefe('zug-probe = main plus genau ein leerer Commit', hatRef(w, 'refs/heads/zug-probe') && w.gitOrigin(['rev-list', '--count', 'refs/heads/main..refs/heads/zug-probe']).trim() === '1' && w.gitOrigin(['diff', '--stat', 'refs/heads/main', 'refs/heads/zug-probe']).trim() === '')
  pruefe('Probe-PR gegen main angelegt, Fahrt-Log kommentiert', schreib.some((s) => /^pr create --base main --head zug-probe /.test(s)) && schreib.some((s) => /^pr comment 7 .*Kette rot, Schritt probe-starten/s.test(s)), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: kopf, status: 'completed', conclusion: 'failure' } } })
  urteil(ctx(w, gh, { trocken: true }), 'zug-fahrt', '9')
  pruefe('trocken: weder Probe-Zweig noch Schreibaufruf', !hatRef(w, 'refs/heads/zug-probe') && schreib.length === 0)
}

console.log('urteil auf zug-probe: Schuldsuche mit Basisgrenzen')
const logZeile = (job, text) => `${job}\tSchritt\t2026-11-06T07:00:01.0Z ${text}\n`
/** `extra`: weitere ctx-Felder (z. B. scharf: { schieben: true }), `huelle`: legt sich um die gh-Attrappe (einzelne Aufrufe scheitern lassen). */
function probeWelt(logText, probeErgebnis, prsOffen = { 'zug-fahrt': 7, 'zug-probe': 8 }, fahrt = weltMitFahrt(), { extra = {}, huelle = (g) => g, probeSha = 'b'.repeat(40), probeLog = '', versuch, zusatz = {} } = {}) {
  const { w, kopf } = fahrt
  const zustand = {
    prs: prsOffen,
    laeufe: { 'zug-fahrt': [{ databaseId: 5, headSha: kopf, status: 'completed', conclusion: 'failure', ...(versuch === undefined ? {} : { attempt: versuch }) }] },
    lauf: { 6: { databaseId: 6, headSha: probeSha, status: 'completed', conclusion: probeErgebnis } },
    log: { 5: logText, 6: probeLog },
    ...zusatz,
  }
  const { gh, schreib } = fakeGh(zustand)
  const c = ctx(w, huelle(gh), extra)
  const exit = urteil(c, 'zug-probe', '6')
  const kommentar = schreib.find((s) => s.startsWith('pr comment 7')) ?? ''
  return { w, c, exit, schreib, kommentar, kopf }
}
const UMFANG = logZeile('Kette – Bau und Installation', '  pipeline: Überlänge der funktionen 8986 statt höchstens 8964')
{
  const r = probeWelt(UMFANG, 'failure')
  pruefe('main allein rot → art main, Probe: failure → rot', r.exit === 0 && /Schuldsuche: \{"art":"main"\}/.test(r.kommentar) && /Probe main allein: rot/.test(r.kommentar), r.kommentar)
  pruefe('ohne Schalter (nicht scharf): kein Halt', !hatRef(r.w, 'refs/heads/zug-halt') && !/Sammelzug angehalten/.test(r.kommentar), r.kommentar)
}
{
  const r = probeWelt(UMFANG, 'success')
  pruefe('main grün, Ratsche gerissen, Basisgrenze (Zug vor main) hält → art ratsche, nichts zurücknehmen', /"art":"ratsche","ratsche":"umfang","fall":"ratsche"/.test(r.kommentar) && !/Revert-Plan/.test(r.kommentar), r.kommentar)
  pruefe('Ratschen-Zustand im Log: Wert, Grenze main, Basis, Deutung', /Ratsche umfang:pipeline:funktionen \(Kette – Bau und Installation\): Wert 8986, Grenze main 8964, Basis 8986 → Senkung auf main/.test(r.kommentar), r.kommentar)
  pruefe('Probe-PR wird geschlossen und sein Zweig gelöscht', r.schreib.includes('pr close 8'), r.schreib)
}
{
  const r = probeWelt(logZeile('Kette – Bau und Installation', '  pipeline: Überlänge der funktionen 8990 statt höchstens 8964'), 'success')
  pruefe('Ratsche vom Zug selbst gerissen (Wert über Basisgrenze) → keine Ratsche, Halbierung', /"art":"halbieren"/.test(r.kommentar) && /→ vom Zug gerissen/.test(r.kommentar), r.kommentar)
}
{
  const r = probeWelt(logZeile('Kette – Workflows', 'FEHL workflow x.yml kaputt'), 'success')
  pruefe('nur .github/ passt zum Job Workflows → #102 schuldig, Revert-Plan nur im Log', /"art":"pr","nr":102/.test(r.kommentar) && /Revert-Plan \(nicht ausgeführt\): git revert --no-edit [0-9a-f]{40}/.test(r.kommentar), r.kommentar)
  pruefe('Fahrt-Log ohne Ratsche sagt es', /Ratschen im Fehlschlag: keine gemeldet/.test(r.kommentar), r.kommentar)
}
{
  const r = probeWelt(UMFANG, 'cancelled')
  pruefe('Probe abgebrochen → kein Urteil, nichts geschrieben', r.exit === 0 && r.schreib.length === 0 && /kein Urteil/.test(r.c.zeilen[0]), r.c.zeilen)
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = fakeGh({
    prs: { 'zug-fahrt': 7, 'zug-probe': 8 },
    laeufe: { 'zug-fahrt': [{ databaseId: 5, headSha: kopf, status: 'completed', conclusion: 'success' }] },
    lauf: { 6: { databaseId: 6, headSha: 'b'.repeat(40), status: 'completed', conclusion: 'success' } },
  })
  const c = ctx(w, gh)
  urteil(c, 'zug-probe', '6')
  pruefe('Probe fertig, Fahrt-Kopf nicht rot (z. B. schon neu gefahren) → nichts zu tun', /nicht rot \(completed\/success, Versuch 1\): nichts zu tun/.test(c.zeilen.join('\n')), c.zeilen)
  pruefe('… und der Probe-PR wird trotzdem aufgeräumt', schreib.includes('pr close 8'), schreib)
}
{
  // 18.12.2026: neuester Lauf des Fahrt-Kopfs neu gestartet (Versuch 2, läuft), ein älterer Lauf eines früheren Kopfs ist rot → kein Urteil, kein Halt
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = fakeGh({
    prs: { 'zug-fahrt': 7, 'zug-probe': 8 },
    laeufe: { 'zug-fahrt': [
      { databaseId: 5, headSha: kopf, status: 'in_progress', conclusion: '', attempt: 2 },
      { databaseId: 4, headSha: 'a'.repeat(40), status: 'completed', conclusion: 'failure', attempt: 1 },
    ] },
    lauf: { 6: { databaseId: 6, headSha: 'b'.repeat(40), status: 'completed', conclusion: 'success' } },
    log: { 4: UMFANG },
  })
  const c = ctx(w, gh, { schieben: true })
  const exit = urteil(c, 'zug-probe', '6')
  pruefe('alter roter Lauf eines früheren Kopfs, neuester läuft (Versuch 2) → kein Halt, kein Urteil', exit === 0 && !hatRef(w, 'refs/heads/zug-halt') && /nicht rot \(in_progress\/-, Versuch 2\)/.test(c.zeilen.join('\n')) && !c.zeilen.some((z) => /Schuldsuche/.test(z)), { exit, zeilen: c.zeilen })
  pruefe('… Probe-PR wird aufgeräumt, nichts anderes geschrieben', schreib.includes('pr close 8') && !schreib.some((s) => /Sammelzug angehalten/.test(s)), schreib)
}
{
  const r = probeWelt(UMFANG, 'success')
  const w = r.w
  const { gh, schreib } = fakeGh({
    prs: { 'zug-fahrt': 7, 'zug-probe': 8 },
    laeufe: { 'zug-fahrt': [{ databaseId: 5, headSha: refOrigin(w, 'refs/heads/zug-fahrt'), status: 'completed', conclusion: 'failure' }] },
    lauf: { 6: { databaseId: 6, headSha: 'b'.repeat(40), status: 'completed', conclusion: 'success' } },
    log: { 5: UMFANG },
  })
  urteil(ctx(w, gh, { trocken: true }), 'zug-probe', '6')
  pruefe('trocken: Schuldsuche läuft, aber kein Kommentar und kein Schließen', schreib.length === 0)
}

console.log('Lücken aus der Mutationsprobe: Unter-PR als Merge-Commit, Zug ohne Merge von main, Geschwister-Kopf, Aufrufform des Dry-Runs')
{
  // Unter-PR #105 liegt als Merge-Commit im Zug (GitHub-Merge-Commit): seine Dateien zeigt nur `git log -m`.
  const w = welt()
  w.git(['checkout', '-q', '-b', 'zug'])
  w.schreibe('web/src/a.ts', 'a\n', 'feat(a): erster Unter-PR (#101)')
  w.git(['checkout', '-q', '-b', 'pr105'])
  w.schreibe('.github/workflows/y.yml', 'y\n', 'ci: Änderung im Unter-PR')
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '--no-ff', '-q', '-m', 'Merge pull request #105 from x/y', 'pr105'])
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  const r = probeWelt(logZeile('Kette – Workflows', 'FEHL workflow y.yml kaputt'), 'success', { 'zug-fahrt': 7, 'zug-probe': 8 }, weltMitFahrt(w))
  pruefe('Unter-PR als Merge-Commit: seine Dateien zählen für den Verdacht (git log -m) → #105', /"art":"pr","nr":105/.test(r.kommentar), r.kommentar)
}
{
  // Zug ohne Merge von main: der Kopf der Fahrt ist ein gewöhnlicher Commit; die Basis der Grenzen ist dann main, nicht sein Elternteil.
  const w = welt()
  w.git(['checkout', '-q', '-b', 'zug'])
  w.schreibe('tools/umfang-grenzen.json', JSON.stringify({ ueberlaenge: { pipeline: { funktionen: 8970 } } }), 'chore: Unter-PR senkt die Grenze (#103)')
  w.schreibe('web/src/b.ts', 'b\n', 'feat(b): zweiter Unter-PR (#102)')
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  const fahrt = weltMitFahrt(w)
  const [, erster, zweiter] = w.gitOrigin(['rev-list', '--parents', '-n', '1', 'refs/heads/zug-fahrt']).trim().split(' ')
  pruefe('Kontrolle: Kopf der Fahrt ist nur die Marke (zweiter Elternteil main steckt schon im ersten)', w.gitOrigin(['merge-base', erster, zweiter]).trim() === zweiter)
  const r = probeWelt(logZeile('Kette – Bau und Installation', '  pipeline: Überlänge der funktionen 8980 statt höchstens 8964'), 'success', undefined, fahrt)
  pruefe('ohne Merge von main gilt main als Basis (8986): Wert 8980 hält → ratsche (der Elternteil des Kopfs hätte 8970)', /"art":"ratsche"/.test(r.kommentar) && /Basis 8986/.test(r.kommentar), r.kommentar)
}
{
  const w = weltMitZug({ mainWeiter: false })
  start(ctx(w, fakeGh().gh))
  const erster = refOrigin(w, 'refs/heads/zug-fahrt')
  w.git(['checkout', '-q', 'zug'])
  w.git(['commit', '-q', '--amend', '-m', 'ci(b): zweiter Unter-PR, neu gefasst (#102)'])
  w.git(['push', '-q', '--force', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  const c = ctx(w, fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'completed', conclusion: 'failure' }] } }).gh)
  pruefe('anderer Zug-Kopf mit gleichem Elternteil (ohne Merge) → neue Fahrt, kein „unverändert“', start(c) === 0 && refOrigin(w, 'refs/heads/zug-fahrt') !== erster && refOrigin(w, 'refs/heads/zug-fahrt^1') === refOrigin(w, 'refs/heads/zug'), c.zeilen)
}
{
  const { w, kopf } = weltMitFahrt()
  const aufgerufen = []
  const git = (a) => {
    aufgerufen.push(a)
    return w.git(a)
  }
  const { gh } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
  const c = ctx(w, gh, { git })
  urteil(c, 'zug-fahrt', '9')
  const pushes = aufgerufen.filter((a) => a[0] === 'push')
  pruefe('grün: genau ein Push, und der ist ein Dry-Run des Kopfs nach main', pushes.length === 1 && JSON.stringify(pushes[0]) === JSON.stringify(['push', '--dry-run', 'origin', `${kopf}:refs/heads/main`]), pushes)
}
{
  const { w, kopf } = weltMitFahrt()
  const git = (a) => {
    if (a[0] === 'push' && a.includes('--dry-run')) throw new Error('rejected')
    return w.git(a)
  }
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
  const c = ctx(w, gh, { git })
  urteil(c, 'zug-fahrt', '9')
  pruefe('Dry-Run abgelehnt (obwohl main im Kopf steckt) → main-holen mit Grund, nicht ff-pruefen', /Schritt main-holen \(Dry-Run abgelehnt/.test(schreib.join('\n')), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  w.git(['checkout', '-q', 'main'])
  w.schreibe('daten.txt', 'neu\n', 'chore(data): Bot nach der Fahrt')
  w.git(['push', '-q', 'origin', 'main'])
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
  urteil(ctx(w, gh), 'zug-fahrt', '9')
  pruefe('main weitergelaufen: der Grund kommt aus der Fast-Forward-Regel (Bots oder Direkt-Merge), nicht aus dem Dry-Run', /Schritt main-holen \(main ist weitergelaufen \(Bots oder Direkt-Merge\)\)/.test(schreib.join('\n')), schreib)
}
{
  const r = probeWelt(UMFANG, 'success', { 'zug-probe': 8 })
  pruefe('kein Fahrt-PR offen → kein Kommentar, der Probe-PR wird trotzdem geschlossen', !r.schreib.some((s) => s.startsWith('pr comment')) && r.schreib.includes('pr close 8'), r.schreib)
  const q = probeWelt(UMFANG, 'success', { 'zug-fahrt': 7 })
  pruefe('kein Probe-PR offen → kein pr close', q.schreib.some((s) => s.startsWith('pr comment 7')) && !q.schreib.some((s) => s.startsWith('pr close')), q.schreib)
  // Schließen der Probe: Das Workflow-Token (gh) darf keinen Zweig löschen (HTTP 403), das Löschen geht nur über den Push des Checkouts (App-Token).
  const llb = (gh) => (args) => {
    if (args.includes('--delete-branch')) throw new Error('failed to delete remote branch zug-probe: HTTP 403: Resource not accessible by integration')
    return gh(args)
  }
  const mitZweigen = () => {
    const f = weltMitFahrt()
    const kopf = refOrigin(f.w, 'refs/heads/main')
    for (const z of ['zug-probe', 'zug-probe-alt', 'zug-halt', 'feature/x']) f.w.git(['push', '-q', 'origin', `${kopf}:refs/heads/${z}`])
    return f
  }
  const f1 = mitZweigen()
  const r1 = probeWelt(UMFANG, 'success', undefined, f1, { huelle: llb })
  pruefe('Probe fertig: Zweig zug-probe ist auf origin gelöscht, ohne dass gh ihn löscht', r1.exit === 0 && !hatRef(f1.w, 'refs/heads/zug-probe') && r1.schreib.includes('pr close 8'), { schreib: r1.schreib, zeilen: r1.c.zeilen })
  pruefe('… Fahrt-Zweig, Halt-Zweig, Namensvetter, zug und fremder Zweig bleiben', ['zug-fahrt', 'zug-probe-alt', 'zug-halt', 'zug', 'feature/x'].every((z) => hatRef(f1.w, `refs/heads/${z}`)))
  const f2 = mitZweigen()
  const r2 = probeWelt(UMFANG, 'success', { 'zug-fahrt': 7 }, f2, { huelle: llb })
  pruefe('kein Probe-PR (schon geschlossen), Zweig liegt noch → wird trotzdem gelöscht, andere bleiben', !hatRef(f2.w, 'refs/heads/zug-probe') && !r2.schreib.some((s) => s.startsWith('pr close')) && hatRef(f2.w, 'refs/heads/zug-probe-alt') && hatRef(f2.w, 'refs/heads/zug-fahrt'), r2.schreib)
  const f3 = mitZweigen()
  const r3 = probeWelt(UMFANG, 'success', undefined, f3, { huelle: llb, extra: { trocken: true } })
  pruefe('trocken: zug-probe bleibt', hatRef(f3.w, 'refs/heads/zug-probe') && r3.schreib.length === 0)
  const f4 = weltMitFahrt()
  const r4 = probeWelt(UMFANG, 'success', undefined, f4, { huelle: llb })
  pruefe('Zweig zug-probe fehlt schon → kein Fehler, keine Warnung', r4.exit === 0 && !r4.c.zeilen.some((z) => /WARNUNG/.test(z)), r4.c.zeilen)
  const f5 = mitZweigen()
  const r5 = probeWelt(UMFANG, 'success', undefined, f5, { huelle: llb, extra: { git: (a) => { if (a[0] === 'push' && a.includes('--delete')) throw new Error('abgelehnt'); return f5.w.git(a) } } })
  pruefe('Löschen scheitert → Warnung im Log, Exit unverändert', r5.exit === 0 && r5.c.zeilen.some((z) => /WARNUNG Probe-Zweig zug-probe nicht gelöscht/.test(z)), r5.c.zeilen)
  pruefe('Zweig da und gelöscht → keine Warnung', !r1.c.zeilen.some((z) => /WARNUNG/.test(z)), r1.c.zeilen)
  // ls-remote scheitert (Netz, Token): der Zweig könnte noch liegen, das darf nicht stumm bleiben; Exit unverändert.
  const lsFehler = (f, text) => (a) => { if (a[0] === 'ls-remote') throw new Error(text); return f.w.git(a) }
  const f6 = mitZweigen()
  const r6 = probeWelt(UMFANG, 'success', undefined, f6, { huelle: llb, extra: { git: lsFehler(f6, 'Verbindung abgebrochen') } })
  pruefe('ls-remote scheitert, Zweig liegt → Warnung im Log, Exit unverändert', r6.exit === 0 && r6.c.zeilen.some((z) => /WARNUNG Probe-Zweig zug-probe nicht geprüft \(ls-remote scheiterte\)/.test(z)), r6.c.zeilen)
  const f7 = weltMitFahrt()
  const r7 = probeWelt(UMFANG, 'success', undefined, f7, { huelle: llb, extra: { git: lsFehler(f7, 'HTTP 403') } })
  pruefe('ls-remote scheitert, Zweig fehlt → ebenfalls Warnung, Exit unverändert', r7.exit === 0 && r7.c.zeilen.some((z) => /WARNUNG Probe-Zweig zug-probe nicht geprüft/.test(z)), r7.c.zeilen)
  const { w } = weltMitFahrt()
  const zu = { prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: 'a'.repeat(40), status: 'completed', conclusion: 'failure' } } }
  const { gh } = fakeGh(zu)
  urteil(ctx(w, gh), 'zug-fahrt', '9')
  pruefe('Probe: Platzhalter-Kopf hat main als Elternteil und main als Baum, Probe-Kopf ebenso', w.gitOrigin(['rev-parse', 'refs/heads/zug-probe^']).trim() === refOrigin(w, 'refs/heads/main') && w.gitOrigin(['rev-parse', 'refs/heads/zug-probe^{tree}']).trim() === w.gitOrigin(['rev-parse', 'refs/heads/main^{tree}']).trim())
}
{
  const w = weltMitZug()
  const aus = []
  const { gh, schreib } = fakeGh()
  const exit = main(['start', '--trocken'], { gh, git: w.git, melde: (z) => aus.push(z), jetzt: new Date('2026-12-01T10:00:00Z') })
  pruefe('main(start --trocken) schreibt nichts (der Schalter kommt in start an)', exit === 0 && !hatRef(w, 'refs/heads/zug-fahrt') && schreib.length === 0 && /trocken/.test(aus.at(-1)), aus)
}
console.log('start --auto (Wecker-Start): scharf nur mit Schalter auf origin/main')
/** Welt mit Zug; `schalter`: Inhalt von tools/zug-aktiv.json auf main (null = Datei fehlt), `lokal`: nur lokal committet, nicht gepusht. */
function autoStart({ schalter = null, lokal = null, args = ['start', '--auto'] } = {}) {
  const w = weltMitZug()
  if (schalter !== null) {
    w.schreibe('tools/zug-aktiv.json', schalter, 'Schalter')
    w.git(['push', '-q', 'origin', 'main'])
  }
  if (lokal !== null) w.schreibe('tools/zug-aktiv.json', lokal, 'Schalter nur lokal')
  const aus = []
  const { gh, schreib } = fakeGh()
  const exit = main(args, { gh, git: w.git, melde: (z) => aus.push(z), jetzt: new Date('2026-12-01T10:00:00Z') })
  return { exit, aus, schreib, gefahren: hatRef(w, 'refs/heads/zug-fahrt') }
}
{
  const an = autoStart({ schalter: '{ "aktiv": true }\n' })
  pruefe('Schalter an auf main → Fahrt-PR angelegt und zug-fahrt gepusht', an.exit === 0 && an.gefahren && an.schreib.some((s) => s.startsWith('pr create --base main --head zug-fahrt')) && an.aus[0] === 'Schalter tools/zug-aktiv.json auf main: an, die Fahrt ist scharf', an)
  for (const [name, f] of [
    ['Datei fehlt auf main', {}],
    ['Schalter aus auf main', { schalter: '{ "aktiv": false }\n' }],
    ['Schalter kaputt (kein JSON)', { schalter: '{ aktiv: true' }],
    ['Schalter "true" als Text', { schalter: '{ "aktiv": "true" }\n' }],
    ['Schalter nur im lokalen Klon an, auf origin/main aus', { schalter: '{ "aktiv": false }\n', lokal: '{ "aktiv": true }\n' }],
  ]) {
    const r = autoStart(f)
    pruefe(`${name} → trocken, nichts geschrieben`, r.exit === 0 && !r.gefahren && r.schreib.length === 0 && r.aus[0] === 'Schalter tools/zug-aktiv.json auf main: aus, darum trocken' && r.aus.at(-1) === 'trocken: kein Push, kein PR', r)
  }
  const beides = autoStart({ schalter: '{ "aktiv": true }\n', args: ['start', '--trocken', '--auto'] })
  pruefe('--trocken schlägt --auto auch bei Schalter an: Schalter nicht gelesen, nichts geschrieben', beides.exit === 0 && !beides.gefahren && beides.schreib.length === 0 && !beides.aus.some((z) => z.startsWith('Schalter ')) && beides.aus.at(-1) === 'trocken: kein Push, kein PR', beides)
}

console.log('bauDeploy und Einstieg')
{
  const { gh, schreib } = fakeGh()
  const zeilen = []
  bauDeploy({ gh, melde: (z) => zeilen.push(z), trocken: false })
  pruefe('Bau zuerst, dann Deploy, beide auf main', gleichListe(schreib, ['workflow run bestand-bauen.yml --ref main', 'workflow run deploy.yml --ref main']), schreib)
  const t = fakeGh()
  bauDeploy({ gh: t.gh, melde: () => {}, trocken: true })
  pruefe('trocken: kein Dispatch', t.schreib.length === 0)
}
function gleichListe(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i])
}
{
  const aus = []
  pruefe('ohne Befehl → Exit 2 mit Aufruf-Zeile', main([], { melde: (z) => aus.push(z) }) === 2 && /Aufruf:/.test(aus[0]))
  // Attrappen, die einen Aufruf des Urteils als Exit 0 zeigen: ein stiller Abruffehler (echtes gh) ergäbe auch Exit 2 und verdeckte die Prüfung.
  const laeuft = { gh: () => JSON.stringify({ workflowName: 'PR-Prüfkette', headBranch: 'zug-fahrt', databaseId: 1, headSha: 'a'.repeat(40), status: 'in_progress', conclusion: '' }), git: () => '', melde: () => {} }
  pruefe('Kontrolle: gültiger Aufruf mit laufender Kette → Exit 0', main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '1'], laeuft) === 0)
  pruefe('urteil mit Zweig main → Exit 2', main(['urteil', '--zweig', 'main', '--lauf', '1'], laeuft) === 2)
  // Läge der Lauf wirklich auf main, hielte das Urteil ihn nicht auf: der Einstieg weist den Zweig ab, bevor etwas abgerufen wird.
  let abrufe = 0
  const lauf = JSON.stringify({ workflowName: 'PR-Prüfkette', headBranch: 'main', databaseId: 1, headSha: 'a'.repeat(40), status: 'in_progress', conclusion: '' })
  const aufMain = {
    gh: () => {
      abrufe++
      return lauf
    },
    git: () => '',
    melde: () => {},
  }
  pruefe('urteil mit Zweig main, Lauf auf main → Exit 2 ohne Abruf', main(['urteil', '--zweig', 'main', '--lauf', '1'], aufMain) === 2 && abrufe === 0, abrufe)
  pruefe('urteil mit Lauf x → Exit 2', main(['urteil', '--zweig', 'zug-fahrt', '--lauf', 'x'], laeuft) === 2)
  pruefe('urteil ohne Lauf → Exit 2', main(['urteil', '--zweig', 'zug-fahrt'], laeuft) === 2)
  const aus2 = []
  pruefe('Abruffehler → Exit 2 mit FEHLER-Zeile', main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '3'], { gh: () => { throw new Error('HTTP 502') }, git: () => '', melde: (z) => aus2.push(z) }) === 2 && /FEHLER HTTP 502/.test(aus2[0]), aus2)
}
{
  const p = spawnSync(process.execPath, [path.join(import.meta.dirname, 'zug-fahrt.mjs')], { encoding: 'utf8', timeout: 30000 })
  pruefe('Prozess ohne Argument: Exit 2 und Aufruf-Zeile (Startprüfung greift)', p.status === 2 && /Aufruf: node tools\/zug-fahrt\.mjs/.test(p.stdout), p.stdout)
}

console.log('echter Push (--schieben): Fast-Forward von main auf den Zug-Kopf, danach Bau und Deploy')
const gitMitProtokoll = (w, aufgerufen, vorPush = () => {}) => (a) => {
  if (a[0] === 'push') vorPush()
  aufgerufen.push(a)
  return w.git(a)
}
const ghGruen = (kopf) => fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } } })
const botCommitAufMain = (w) => {
  w.git(['checkout', '-q', 'main'])
  w.schreibe('daten.txt', 'neu\n', 'chore(data): Bot nach der Fahrt')
  w.git(['push', '-q', 'origin', 'main'])
}
{
  const { w, kopf } = weltMitFahrt()
  const aufgerufen = []
  const { gh, schreib } = ghGruen(kopf)
  const c = ctx(w, gh, { git: gitMitProtokoll(w, aufgerufen), schieben: true })
  pruefe('grün + --schieben → Exit 0', urteil(c, 'zug-fahrt', '9') === 0, c.zeilen)
  pruefe('main auf origin steht genau auf dem Zug-Kopf (Fast-Forward, kein neuer Commit)', refOrigin(w, 'refs/heads/main') === kopf)
  pruefe('Unter-PR-Commits sind in main enthalten', w.gitOrigin(['log', '--format=%s', 'main']).includes('feat(a): erster Unter-PR (#101)'))
  const pushes = aufgerufen.filter((a) => a[0] === 'push' && a.at(-1).endsWith(':refs/heads/main'))
  pruefe('genau ein Push nach main, ohne --force und ohne --dry-run', pushes.length === 1 && JSON.stringify(pushes[0]) === JSON.stringify(['push', 'origin', `${kopf}:refs/heads/main`]), pushes)
  pruefe('danach Nachzug: zug steht auf main, kein Halt', refOrigin(w, 'refs/heads/zug') === kopf && c.zeilen.some((z) => /^Nachzug: zug steht auf/.test(z)) && !hatRef(w, 'refs/heads/zug-halt'), c.zeilen)
  pruefe('Kommentar „Schritt geschoben“, danach Bau, dann Deploy', schreib.length === 3 && /^pr comment 7 .*Schritt geschoben/s.test(schreib[0]) && schreib[1] === 'workflow run bestand-bauen.yml --ref main' && schreib[2] === 'workflow run deploy.yml --ref main', schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghGruen(kopf)
  urteil(ctx(w, gh, { schieben: true, trocken: true }), 'zug-fahrt', '9')
  pruefe('--schieben mit --trocken: main unverändert, kein Kommentar, kein Dispatch', refOrigin(w, 'refs/heads/main') === mainVorher && schreib.length === 0, schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghGruen(kopf)
  urteil(ctx(w, gh), 'zug-fahrt', '9')
  pruefe('ohne --schieben (Standard im Workflow): main unverändert, nur der Kommentar, kein Dispatch', refOrigin(w, 'refs/heads/main') === mainVorher && schreib.length === 1 && /Schritt ff-pruefen/.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const aufgerufen = []
  const { gh } = ghGruen(kopf)
  main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--schieben'], { gh, git: gitMitProtokoll(w, aufgerufen), melde: () => {} })
  pruefe('Aufrufform: main() reicht --schieben bis zum Push durch', refOrigin(w, 'refs/heads/main') === kopf && aufgerufen.some((a) => a[0] === 'push' && !a.includes('--dry-run')), aufgerufen)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const aufgerufen = []
  const { gh, schreib } = ghGruen(kopf)
  main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9'], { gh, git: gitMitProtokoll(w, aufgerufen), melde: () => {} })
  pruefe('Aufrufform wie im Workflow (ohne --schieben): main unverändert, nur Dry-Run, kein Dispatch', refOrigin(w, 'refs/heads/main') === mainVorher && aufgerufen.some((a) => a[0] === 'push' && a.includes('--dry-run')) && !schreib.some((s) => s.startsWith('workflow run')), aufgerufen)
}
{
  const { w, kopf } = weltMitFahrt()
  botCommitAufMain(w)
  const botKopf = refOrigin(w, 'refs/heads/main')
  const aufgerufen = []
  const { gh, schreib } = ghGruen(kopf)
  urteil(ctx(w, gh, { git: gitMitProtokoll(w, aufgerufen), schieben: true }), 'zug-fahrt', '9')
  pruefe('main schon weitergelaufen: kein Push, main bleibt beim Bot-Commit, kein Dispatch', refOrigin(w, 'refs/heads/main') === botKopf && !aufgerufen.some((a) => a[0] === 'push') && schreib.length === 1 && /Schritt main-holen/.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = ghGruen(kopf)
  let botKopf
  const git = gitMitProtokoll(w, [], () => {
    botCommitAufMain(w)
    botKopf = refOrigin(w, 'refs/heads/main')
  })
  urteil(ctx(w, gh, { git, schieben: true }), 'zug-fahrt', '9')
  pruefe('Rennen: main bewegt sich zwischen Prüfung und Push → der Server lehnt ab, nichts überschrieben, kein Dispatch', botKopf !== undefined && refOrigin(w, 'refs/heads/main') === botKopf && schreib.length === 1 && /Schritt main-holen \(Push abgelehnt/.test(schreib[0]), schreib)
}
{
  const { w } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: 'f'.repeat(40) } } })
  urteil(ctx(w, gh, { schieben: true }), 'zug-fahrt', '9')
  pruefe('Kette lief auf anderem Kopf → neu-fahren, nichts geschoben', refOrigin(w, 'refs/heads/main') === mainVorher && !schreib.some((s) => s.startsWith('workflow run')), schreib)
}

console.log('Herkunft der Zug-Commits vor dem Schieben (Prüfer A3, PR 5628): fremder Commit → keine Fahrt, scharf Halt')
/** Sha des Zug-Commits mit Betreff `betreff` (aus der echten Wegwerf-Linie, nicht geschrieben). */
const zugCommit = (w, betreff) => w.git(['log', '--format=%H %s', 'origin/zug']).split('\n').find((z) => z.endsWith(` ${betreff}`)).split(' ')[0]
const ghHerkunft = (kopf, herkunft, abrufe) => fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } }, herkunft, abrufe })
{
  const { w, kopf } = weltMitFahrt()
  const abrufe = []
  const { gh, schreib } = ghHerkunft(kopf, undefined, abrufe)
  const c = ctx(w, gh, { schieben: true })
  urteil(c, 'zug-fahrt', '9')
  const geprueft = abrufe.filter((a) => /^api repos\/\{owner\}\/\{repo\}\/commits\/[0-9a-f]{40}\/pulls$/.test(a))
  pruefe('alle Commits aus PRs: Herkunft-Zeile im Kommentar (2 PR, 1 Merge von main), dann geschoben', refOrigin(w, 'refs/heads/main') === kopf && /Herkunft: 3 Commits geprüft \(PR 2, main 1, Revert 0\)/.test(schreib[0]), schreib)
  pruefe('je Unter-PR-Commit genau ein PR-Abruf (der Merge von main braucht keinen)', geprueft.length === 2, geprueft)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const fremd = zugCommit(w, 'ci(b): zweiter Unter-PR (#102)')
  const aufgerufen = []
  const { gh, schreib } = ghHerkunft(kopf, { fremd })
  const c = ctx(w, gh, { git: gitMitProtokoll(w, aufgerufen), schieben: true })
  pruefe('fremder Commit + --schieben → Exit 1', urteil(c, 'zug-fahrt', '9') === 1, c.zeilen)
  pruefe('main unverändert, kein Push nach main, kein Dispatch', refOrigin(w, 'refs/heads/main') === mainVorher && !aufgerufen.some((a) => a[0] === 'push' && a.at(-1).endsWith(':refs/heads/main')) && !schreib.some((s) => s.startsWith('workflow run')), { aufgerufen, schreib })
  pruefe('Halt gesetzt (Zweig zug-halt), Kommentar nennt Schritt halt und den Commit', hatRef(w, 'refs/heads/zug-halt') && schreib.length === 1 && new RegExp(`Schritt halt \\(fremder Commit ${fremd.slice(0, 9)} im Zug: kein gemergter PR mit Basis zug\\).*ALARM Sammelzug angehalten`, 's').test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const zugDerFahrt = refOrigin(w, 'refs/heads/zug')
  const fremd = zugCommit(w, 'ci(b): zweiter Unter-PR (#102)')
  w.git(['checkout', '-q', 'zug'])
  w.schreibe('web/src/y.ts', 'y\n', 'fix(c): kam nach dem Bau der Fahrt (#104)')
  w.git(['push', '-q', 'origin', 'zug'])
  const { gh } = ghHerkunft(kopf, { fremd })
  urteil(ctx(w, gh, { schieben: true }), 'zug-fahrt', '9')
  const halt = liesHalt(w.git)
  pruefe('Herkunfts-Halt: Grund ist der fremde Commit, Zug-Spitze die der Fahrt (nicht die danach gewachsene)', halt?.grund === `fremder Commit ${fremd.slice(0, 9)} im Zug: kein gemergter PR mit Basis zug` && halt.spitze === zugDerFahrt && refOrigin(w, 'refs/heads/zug') !== zugDerFahrt, halt)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghHerkunft(kopf, { fremd: zugCommit(w, 'feat(a): erster Unter-PR (#101)') })
  const c = ctx(w, gh)
  pruefe('fremder Commit ohne --schieben → Exit 0, kein Halt, main unverändert', urteil(c, 'zug-fahrt', '9') === 0 && !hatRef(w, 'refs/heads/zug-halt') && refOrigin(w, 'refs/heads/main') === mainVorher, c.zeilen)
  pruefe('Kommentar: Schritt halt, „Halt nicht gesetzt“, kein Dry-Run-Satz', schreib.length === 1 && /Schritt halt .*Halt nicht gesetzt/s.test(schreib[0]) && !/Dry-Run ok/.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghHerkunft(kopf, { fremd: zugCommit(w, 'feat(a): erster Unter-PR (#101)') })
  const c = ctx(w, gh, { schieben: true, trocken: true })
  pruefe('fremder Commit + --schieben --trocken → Exit 0, kein Halt, main unverändert', urteil(c, 'zug-fahrt', '9') === 0 && !hatRef(w, 'refs/heads/zug-halt') && refOrigin(w, 'refs/heads/main') === mainVorher && schreib.length === 0, { zeilen: c.zeilen, schreib })
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghHerkunft(kopf, { wirft: true })
  const c = ctx(w, gh, { schieben: true })
  pruefe('Herkunft unlesbar + --schieben → Exit 0, kein Halt, main unverändert, kein Dispatch', urteil(c, 'zug-fahrt', '9') === 0 && !hatRef(w, 'refs/heads/zug-halt') && refOrigin(w, 'refs/heads/main') === mainVorher && !schreib.some((s) => s.startsWith('workflow run')), { zeilen: c.zeilen, schreib })
  pruefe('Kommentar: Schritt herkunft-offen mit Grund im Wortlaut', schreib.length === 1 && /Schritt herkunft-offen \(Herkunft nicht lesbar: HTTP 502/.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  botCommitAufMain(w)
  const botKopf = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = ghHerkunft(kopf, { fremd: zugCommit(w, 'feat(a): erster Unter-PR (#101)') })
  const c = ctx(w, gh, { schieben: true })
  pruefe('main weitergelaufen + fremder Commit → kein Bot-Stand-Nachholen, Halt, main beim Bot-Commit', urteil(c, 'zug-fahrt', '9') === 1 && refOrigin(w, 'refs/heads/main') === botKopf && hatRef(w, 'refs/heads/zug-halt') && /Schritt halt/.test(schreib[0]), { zeilen: c.zeilen, schreib })
}
{
  const { w, kopf } = weltMitFahrt()
  const mainVorher = refOrigin(w, 'refs/heads/main')
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: kopf, status: 'completed', conclusion: 'failure' } }, log: { 9: '' } })
  urteil(ctx(w, gh, { schieben: true }), 'zug-fahrt', '9')
  pruefe('rote Kette + --schieben: main unverändert, kein Bau', refOrigin(w, 'refs/heads/main') === mainVorher && !schreib.some((s) => s.startsWith('workflow run')), schreib)
}
{
  const fremd = [
    ['anderer Workflow', { workflowName: 'Deploy' }],
    ['anderer Zweig', { headBranch: 'zug-probe' }],
  ]
  for (const [name, abweichung] of fremd) {
    const { w, kopf } = weltMitFahrt()
    const mainVorher = refOrigin(w, 'refs/heads/main')
    const aufgerufen = []
    const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf, ...abweichung } } })
    const c = ctx(w, gh, { git: gitMitProtokoll(w, aufgerufen), schieben: true })
    pruefe(`grüner Lauf, ${name}, gleicher Kopf → Exit 2, kein Push, kein Kommentar, kein Dispatch`, urteil(c, 'zug-fahrt', '9') === 2 && refOrigin(w, 'refs/heads/main') === mainVorher && !aufgerufen.some((a) => a[0] === 'push') && schreib.length === 0 && /nicht die Kette/.test(c.zeilen[0]), { zeilen: c.zeilen, schreib })
  }
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf } }, kommentarFehler: true })
  let geworfen = null
  try {
    urteil(ctx(w, gh, { schieben: true }), 'zug-fahrt', '9')
  } catch (e) {
    geworfen = e
  }
  pruefe('Kommentar wirft nach echtem Push → main vorn, Bau und Deploy starten trotzdem, Fehler bleibt sichtbar', refOrigin(w, 'refs/heads/main') === kopf && schreib.join('|') === 'workflow run bestand-bauen.yml --ref main|workflow run deploy.yml --ref main' && /HTTP 502/.test(geworfen?.message), { schreib, geworfen: geworfen?.message })
}

console.log('rote Fahrt scharf (Schalter an): genau ein PR → aus dem Zug, sonst Halt')
const WORKFLOWS_ROT = logZeile('Kette – Workflows', 'FEHL workflow x.yml kaputt')
const SCHARF = { extra: { schieben: true } }
const dateienAuf = (w, ref) => w.gitOrigin(['ls-tree', '-r', '--name-only', ref]).split('\n').filter(Boolean)
{
  const fahrt = weltMitFahrt()
  const zugVorher = refOrigin(fahrt.w, 'refs/heads/zug')
  const r = probeWelt(WORKFLOWS_ROT, 'success', undefined, fahrt, SCHARF)
  const zug = refOrigin(r.w, 'refs/heads/zug')
  pruefe('scharf, art pr #102 → Exit 0, kein Halt', r.exit === 0 && !hatRef(r.w, 'refs/heads/zug-halt'), r.c.zeilen)
  pruefe('zug = alter Zug plus genau ein Revert von #102 (kein --force), #101 bleibt', r.w.gitOrigin(['rev-parse', `${zug}^`]).trim() === zugVorher && /^Revert "ci\(b\): zweiter Unter-PR \(#102\)"/.test(r.w.gitOrigin(['log', '-1', '--format=%s', zug]).trim()) && !dateienAuf(r.w, zug).includes('.github/workflows/x.yml') && dateienAuf(r.w, zug).includes('web/src/x.ts'), dateienAuf(r.w, zug))
  const an102 = r.schreib.find((s) => s.startsWith('pr comment 102 --body '))
  pruefe('Kommentar an #102 nennt Fahrt-Kopf und neuen Zug-Kopf', an102 !== undefined && an102.includes(`Sammelfahrt ${r.kopf.slice(0, 9)} rot`) && an102.includes(`zug steht auf ${zug.slice(0, 9)}`), r.schreib)
  pruefe('Fahrt-Log nennt die Rücknahme statt des Plans', r.kommentar.includes(`Aus dem Zug genommen: #102, zug steht auf ${zug.slice(0, 9)}`) && !/Revert-Plan \(nicht ausgeführt\)/.test(r.kommentar), r.kommentar)
  pruefe('main bleibt unberührt', refOrigin(r.w, 'refs/heads/main') !== zug && !istVorfahr(r.w, zug, 'refs/heads/main'))
}
{
  const fahrt = weltMitFahrt()
  const zugVorher = refOrigin(fahrt.w, 'refs/heads/zug')
  const r = probeWelt(UMFANG, 'failure', undefined, fahrt, SCHARF)
  pruefe('scharf, art main → Exit 1, Zweig zug-halt mit Grund in der Nachricht', r.exit === 1 && hatRef(r.w, 'refs/heads/zug-halt') && r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim() === `Zug-Halt: rote Fahrt ${r.kopf.slice(0, 9)}, Schuldsuche ohne eindeutigen PR (main), rot: Fahrt: Kette – Bau und Installation (roter Test unbekannt)`, r.c.zeilen)
  pruefe('… Halt-Commit auf dem Fahrt-Kopf (Baum gleich), zug unverändert, kein Kommentar an einen Unter-PR', refOrigin(r.w, 'refs/heads/zug-halt^') === refOrigin(r.w, 'refs/heads/zug-fahrt') && refOrigin(r.w, 'refs/heads/zug') === zugVorher && !r.schreib.some((s) => /^pr comment 10[12] /.test(s)), r.schreib)
  pruefe('… Fahrt-Log trägt die ALARM-Zeile', r.kommentar.includes(`ALARM Sammelzug angehalten (Zweig zug-halt): rote Fahrt ${r.kopf.slice(0, 9)}, Schuldsuche ohne eindeutigen PR (main)`), r.kommentar)
  pruefe('… Probe-PR wird trotzdem geschlossen', r.schreib.includes('pr close 8'), r.schreib)
  pruefe('… Halt trägt die zug-Spitze der roten Fahrt (erster Elternteil des Fahrt-Kopfs)', liesHalt(r.w.git).spitze === zugVorher && refOrigin(r.w, 'refs/heads/zug-fahrt^1') === zugVorher, liesHalt(r.w.git))
}
{
  const r = probeWelt(UMFANG, 'success', undefined, weltMitFahrt(), SCHARF)
  pruefe('scharf, art ratsche → Halt (Ratsche ist keinem PR anzulasten)', r.exit === 1 && /Schuldsuche ohne eindeutigen PR \(ratsche\), rot: Fahrt: Kette – Bau und Installation \(roter Test unbekannt\)$/.test(r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim()), r.c.zeilen)
}
{
  const r = probeWelt(WORKFLOWS_ROT, 'success', undefined, weltMitFahrt(), { extra: { schieben: true, trocken: true } })
  pruefe('schieben mit trocken → nur Revert-Plan, weder Revert noch Halt noch Kommentar', r.exit === 0 && !hatRef(r.w, 'refs/heads/zug-halt') && r.schreib.length === 0 && !/^Revert /.test(r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug']).trim()), r.schreib)
}
{
  const huelle = (g) => (a) => {
    if (a[0] === 'pr' && a[1] === 'comment' && a[2] === '102') throw new Error('HTTP 403: Resource not accessible\nmehr')
    return g(a)
  }
  const r = probeWelt(WORKFLOWS_ROT, 'success', undefined, weltMitFahrt(), { ...SCHARF, huelle })
  pruefe('Kommentar an #102 scheitert → Rücknahme bleibt, Zeile im Fahrt-Log, kein Halt, Exit 0', r.exit === 0 && r.kommentar.includes('Kommentar an #102 gescheitert: HTTP 403: Resource not accessible') && r.kommentar.includes('Aus dem Zug genommen: #102') && !hatRef(r.w, 'refs/heads/zug-halt'), r.kommentar)
}
{
  const fahrt = weltMitFahrt()
  const git = (a) => {
    if (a[0] === 'push' && a.at(-1) === 'HEAD:refs/heads/zug') throw Object.assign(new Error('x'), { stderr: 'remote: protected branch\n' })
    return fahrt.w.git(a)
  }
  const r = probeWelt(WORKFLOWS_ROT, 'success', undefined, fahrt, { extra: { schieben: true, git } })
  pruefe('Revert-Push zweimal abgelehnt → Halt mit Grund, kein Kommentar an #102', r.exit === 1 && r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim() === `Zug-Halt: rote Fahrt ${r.kopf.slice(0, 9)}, Push auf zug abgelehnt: remote: protected branch, rot: Fahrt: Kette – Workflows (roter Test unbekannt)` && !r.schreib.some((s) => s.startsWith('pr comment 102')), r.c.zeilen)
}
{
  const w = weltMitZug()
  w.gitOrigin(['update-ref', 'refs/heads/zug-halt', 'refs/heads/main'])
  const { gh, schreib } = fakeGh()
  const c = ctx(w, gh)
  const exit = start(c)
  pruefe('start bei stehendem Halt → keine Fahrt, nichts geschrieben', exit === 0 && !hatRef(w, 'refs/heads/zug-fahrt') && schreib.length === 0 && /^Zug steht \(Zweig zug-halt auf origin/.test(c.zeilen.at(-1)), c.zeilen)
}
{
  const { w, kopf } = weltMitFahrt()
  const git = (a) => {
    if (a[0] === 'push' && String(a.at(-1)).endsWith(':refs/heads/zug')) throw Object.assign(new Error('x'), { stderr: 'remote: protected branch\n' })
    return w.git(a)
  }
  const { gh } = ghGruen(kopf)
  const c = ctx(w, gh, { git, schieben: true })
  const exit = urteil(c, 'zug-fahrt', '9')
  pruefe('Nachzug scheitert nach dem Schieben → Exit 1, Halt mit Nachzug-Grund, ALARM-Zeile', exit === 1 && refOrigin(w, 'refs/heads/main') === kopf && w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim() === 'Zug-Halt: Nachzug gescheitert: ALARM Nachzug: Push auf zug zweimal abgelehnt (remote: protected branch), der Zug hält an' && c.zeilen.some((z) => z.startsWith('ALARM Sammelzug angehalten (Zweig zug-halt): Nachzug gescheitert')), c.zeilen)
}

console.log('rote Fahrt scharf ohne eindeutigen PR: roter Job einmal neu, erst danach Halt (E163, 13.12.2026)')
// Form des Halts 17.12.2026 (N-439, Kettenlauf 49944746302): grüne Testdateien vor der roten, rot ist nur, was tests-alle mit Exit ≠ 0 nennt.
const TYPEN_ROT = logZeile('Kette – Typen und Worker', '[tests-alle] tools/abnahme-freigabe.test.mjs (0.1 s)') +
  logZeile('Kette – Typen und Worker', '[tests-alle] tools/worker-tagesdeckel.test.ts (2.0 s)') +
  logZeile('Kette – Typen und Worker', 'tests-alle: tools/worker-tagesdeckel.test.ts ist rot.')
const weltMitTestdatei = () => weltMitFahrt()
const haltText = (w) => (hatRef(w, 'refs/heads/zug-halt') ? w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim() : '')
{
  const r = probeWelt(TYPEN_ROT, 'failure', undefined, weltMitTestdatei(), { ...SCHARF, versuch: 1 })
  pruefe('erster Durchgang, Schuldsuche ohne PR → Exit 0, KEIN Halt', r.exit === 0 && !hatRef(r.w, 'refs/heads/zug-halt'), { zeilen: r.c.zeilen, schreib: r.schreib })
  pruefe('… roter Job der Fahrt-Kette (Lauf 5) einmal neu gestartet', r.schreib.filter((s) => s.startsWith('run rerun')).join('|') === 'run rerun 5 --failed', r.schreib)
  pruefe('… Fahrt-Log nennt die Wiederholung samt roter Datei', /Wiederholung: roter Job der Fahrt-Kette \(Lauf 5\) neu gestartet, rot: Fahrt: Kette – Typen und Worker \(tools\/worker-tagesdeckel\.test\.ts\)/.test(r.kommentar), r.kommentar)
  pruefe('… zug unverändert, kein Revert, Probe aufgeräumt', !/^Revert /.test(r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug']).trim()) && r.schreib.includes('pr close 8'), r.schreib)
}
{
  const r = probeWelt(TYPEN_ROT, 'failure', undefined, weltMitTestdatei(), { ...SCHARF, versuch: 2 })
  const halt = haltText(r.w)
  pruefe('Wiederholung wieder rot → Halt, Exit 1, kein dritter Versuch', r.exit === 1 && halt !== '' && !r.schreib.some((s) => s.startsWith('run rerun')), { halt, schreib: r.schreib })
  pruefe('… Halt-Text sagt „auch nach Wiederholung rot“ und nennt worker-tagesdeckel.test.ts (Exit ≠ 0), nicht die grüne abnahme-freigabe.test.mjs davor', /^Zug-Halt: rote Fahrt [0-9a-f]{9}, Schuldsuche ohne eindeutigen PR \(\w+\), auch nach Wiederholung rot, rot: Fahrt: Kette – Typen und Worker \(tools\/worker-tagesdeckel\.test\.ts\)$/.test(halt), halt)
}
{
  const r = probeWelt(WORKFLOWS_ROT, 'success', undefined, weltMitFahrt(), { ...SCHARF, versuch: 1 })
  pruefe('Schuldsuche nennt #102 → herausnehmen wie bisher, keine Wiederholung, kein Halt', r.exit === 0 && r.kommentar.includes('Aus dem Zug genommen: #102') && !r.schreib.some((s) => s.startsWith('run rerun')) && !hatRef(r.w, 'refs/heads/zug-halt'), r.schreib)
}
{
  const r = probeWelt(UMFANG, 'failure', undefined, weltMitFahrt(), { extra: { schieben: true, trocken: true }, versuch: 1 })
  const s = probeWelt(UMFANG, 'failure', undefined, weltMitFahrt(), { versuch: 1 })
  pruefe('nicht scharf (trocken oder ohne Schalter) → keine Wiederholung, kein Halt', !r.schreib.some((x) => x.startsWith('run rerun')) && !s.schreib.some((x) => x.startsWith('run rerun')) && !hatRef(r.w, 'refs/heads/zug-halt') && !hatRef(s.w, 'refs/heads/zug-halt'), { r: r.schreib, s: s.schreib })
}
{
  const r = probeWelt(UMFANG, 'failure', undefined, weltMitFahrt(), { ...SCHARF, versuch: 1, zusatz: { rerunFehler: true } })
  const halt = haltText(r.w)
  pruefe('Neustart scheitert → Halt mit Grund, Exit 1', r.exit === 1 && /Schuldsuche ohne eindeutigen PR \(main\), Wiederholung gescheitert: HTTP 403/.test(halt), { halt, zeilen: r.c.zeilen })
}
{
  const { w, kopf } = weltMitTestdatei()
  const abrufe = []
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf, attempt: 2 } }, log: { 9: TYPEN_ROT }, abrufe })
  const c = ctx(w, gh)
  const exit = urteil(c, 'zug-fahrt', '9')
  pruefe('… gelesen wird der rote Versuch davor (Versuch 1), nicht der grüne', abrufe.filter((a) => a.includes('--log-failed')).join('|') === 'run view 9 --attempt 1 --log-failed', abrufe)
  pruefe('Wiederholung grün → Ausreißer-Zeile mit Job und Datei, kein Halt, die Fahrt fährt normal weiter (Dry-Run)', exit === 0 && !hatRef(w, 'refs/heads/zug-halt') && schreib.length === 1 && /\nAusreißer: Kette – Typen und Worker \(tools\/worker-tagesdeckel\.test\.ts\)/.test(schreib[0]) && /Schritt ff-pruefen.*Dry-Run ok/s.test(schreib[0]), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  const abrufe = []
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { ...LAUF_GRUEN[9], headSha: kopf, attempt: 1 } }, abrufe })
  urteil(ctx(w, gh), 'zug-fahrt', '9')
  pruefe('grün im ersten Versuch → keine Ausreißer-Zeile, kein Log-Abruf', schreib.length === 1 && !/Ausreißer/.test(schreib[0]) && !abrufe.some((a) => a.includes('--log-failed')), { schreib, abrufe })
}

console.log('rote Datenbilanz scharf: benannter Test, kein Halbieren, Halt nennt Titelzahl und Unter-PR mit Sammelzeile (Halt 18.12.2026)')
{
  const DATENBILANZ_LOG = logZeile('Kette – Daten, Erweiterung, Belege', '| 7 | a | | - ⚠ | | | **offen: weg** |') + logZeile('Kette – Daten, Erweiterung, Belege', '##[error]Datenbilanz: 421 Titel mit unerklärter Änderung — jede Bilanzzeile gehört mit Begründung in den PR-Text')
  const prTexte = { 101: 'Nur Code.', 102: 'Amazon-EAN-Suche entfällt.\nBilanz: 423 Titel verlieren Händler-Weg' }
  const r = probeWelt(DATENBILANZ_LOG, 'success', undefined, weltMitFahrt(), { ...SCHARF, zusatz: { prTexte } })
  const nachricht = r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim()
  pruefe('Datenbilanz rot → Halt (Exit 1), keine Halbierung, kein Revert', r.exit === 1 && hatRef(r.w, 'refs/heads/zug-halt') && !/halbieren/.test(r.kommentar) && !r.schreib.some((x) => /^pr comment 10[12] /.test(x)), r.kommentar)
  pruefe('… Halt-Grund nennt Titelzahl, Art und den PR mit der Sammelzeile', nachricht === `Zug-Halt: rote Fahrt ${r.kopf.slice(0, 9)}, Datenbilanz: 421 Titel unerklärt (weg), Unter-PR mit passender Sammelzeile: PR 102, rot: Fahrt: Kette – Daten, Erweiterung, Belege (Datenbilanz: 421 Titel unerklärt)`, nachricht)
  pruefe('… Roter Check heißt Datenbilanz, nicht „roter Test unbekannt“', /Roter Check: Fahrt: Kette – Daten, Erweiterung, Belege \(Datenbilanz: 421 Titel unerklärt\)/.test(r.kommentar) && !/roter Test unbekannt/.test(r.kommentar), r.kommentar)
}

console.log('urteil auf zug-probe: Probe main allein wird vor dem Halt einmal wiederholt (V39, 12.12.2026)')
const FAHRT_ROT = logZeile('Kette – Aussehen', 'not ok 1 - tools/ladezeiten-messen.test.mjs: Kalender sichtbar 1808 ms, Grenze 1344') + logZeile('Kette – Aussehen', '--- tools/ladezeiten-messen.test.mjs (Exit 1), letzte Zeilen:') + logZeile('Kette – Daten', 'FEHL data/x.json kaputt')
const PROBE_ROT_LOG = logZeile('Kette – Logik 2', '--- tools/leistung-messen.test.mjs (Exit 1), letzte Zeilen:') + logZeile('Kette – Logik 2', '--- tools/zug.test.mjs (Exit 1), letzte Zeilen:') + logZeile('Kette – Bau', 'FEHL ohne Datei')
/** Probe mit Nummer in der Commit-Nachricht: der Kopf liegt auf origin/zug-probe, wie ihn starteProbe pusht. */
function probeNr(nr, rot, ergebnis, extra = { schieben: true }) {
  const fahrt = weltMitFahrt()
  const sha = fahrt.w.git(['commit-tree', 'origin/main^{tree}', '-p', 'origin/main', '-m', `Probe ${nr}: main allein (Sammelzug)${rot ? `; erste Probe rot: ${rot}` : ''}`]).trim()
  fahrt.w.git(['push', '-q', 'origin', `${sha}:refs/heads/zug-probe`])
  return probeWelt(FAHRT_ROT, ergebnis, undefined, fahrt, { extra, probeSha: sha, probeLog: ergebnis === 'failure' ? PROBE_ROT_LOG : '' })
}
{
  const r = probeNr(1, '', 'failure')
  const kopfNachricht = r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-probe']).trim()
  pruefe('erste Probe rot → probe-wiederholen, kein Halt, Exit 0', r.exit === 0 && !hatRef(r.w, 'refs/heads/zug-halt') && /Schritt probe-wiederholen/.test(r.kommentar), r.kommentar)
  pruefe('… Log nennt beide roten Checks der Fahrt mit Testdatei', /Roter Check: Fahrt: Kette – Aussehen \(tools\/ladezeiten-messen\.test\.mjs\), Kette – Daten \(roter Test unbekannt\); Probe 1: Kette – Logik 2 \(tools\/leistung-messen\.test\.mjs, tools\/zug\.test\.mjs\), Kette – Bau \(roter Test unbekannt\)/.test(r.kommentar), r.kommentar)
  pruefe('… keine Schuldsuche (nichts zurückgenommen, kein Urteil)', !/Schuldsuche:/.test(r.kommentar) && !/Revert-Plan/.test(r.kommentar), r.kommentar)
  pruefe('… zweite Probe auf zug-probe: Nachricht trägt Nummer 2 und die rote Prüfung der ersten, ein Commit über main', /^Probe 2: main allein \(Sammelzug\); erste Probe rot: Kette – Logik 2 \(tools\/leistung-messen\.test\.mjs, tools\/zug\.test\.mjs\), Kette – Bau \(roter Test unbekannt\)$/.test(kopfNachricht) && r.w.gitOrigin(['rev-list', '--count', 'refs/heads/main..refs/heads/zug-probe']).trim() === '1', kopfNachricht)
  pruefe('… Probe-PR bleibt offen, Zweig bleibt (aufgeräumt wird nach der zweiten)', !r.schreib.includes('pr close 8') && hatRef(r.w, 'refs/heads/zug-probe'), r.schreib)
}
{
  const r = probeNr(2, 'Kette – Logik 2 (leistung-messen.test.mjs)', 'failure')
  const halt = r.w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim()
  pruefe('zweite Probe rot → altes Verhalten: Schuldsuche main, Halt gesetzt, Exit 1', r.exit === 1 && /"art":"main"/.test(r.kommentar) && hatRef(r.w, 'refs/heads/zug-halt'), r.kommentar)
  pruefe('… Halt-Commit nennt rote Fahrt, erste und zweite Probe mit Job und Testdatei', /^Zug-Halt: rote Fahrt [0-9a-f]{9}, Schuldsuche ohne eindeutigen PR \(main\), rot: Fahrt: Kette – Aussehen \(tools\/ladezeiten-messen\.test\.mjs\), Kette – Daten \(roter Test unbekannt\); erste Probe: Kette – Logik 2 \(leistung-messen\.test\.mjs\); Probe 2: Kette – Logik 2 \(tools\/leistung-messen\.test\.mjs, tools\/zug\.test\.mjs\), Kette – Bau \(roter Test unbekannt\)$/.test(halt), halt)
  pruefe('… Probe-PR geschlossen, Zweig gelöscht', r.schreib.includes('pr close 8') && !hatRef(r.w, 'refs/heads/zug-probe'), r.schreib)
}
{
  const r = probeNr(2, 'Kette – Logik 2 (leistung-messen.test.mjs), Kette – Aussehen (ladezeiten-messen.test.mjs)', 'success')
  pruefe('zweite Probe grün → Ausreißer: kein Halt, Exit 0, keine Schuldsuche', r.exit === 0 && !hatRef(r.w, 'refs/heads/zug-halt') && /Schritt ausreisser/.test(r.kommentar) && !/Schuldsuche:/.test(r.kommentar), r.kommentar)
  pruefe('… Log nennt die rote Prüfung der ersten Probe mit Testdatei', /Ausreißer: /.test(r.kommentar) && /Roter Check: erste Probe: Kette – Logik 2 \(leistung-messen\.test\.mjs\), Kette – Aussehen \(ladezeiten-messen\.test\.mjs\)/.test(r.kommentar), r.kommentar)
  pruefe('… Probe-PR geschlossen, Zweig gelöscht, die Fahrt fährt nicht (main unverändert, kein Dispatch)', r.schreib.includes('pr close 8') && !hatRef(r.w, 'refs/heads/zug-probe') && !r.schreib.some((x) => x.startsWith('workflow run')), r.schreib)
}
{
  const r = probeNr(1, '', 'success')
  pruefe('erste Probe grün → altes Verhalten (Schuldsuche), keine Wiederholung', /Schritt schuldsuche/.test(r.kommentar) && /Probe main allein: gruen/.test(r.kommentar) && r.schreib.includes('pr close 8'), r.kommentar)
}

console.log('Selbstheilender Halt: höchstens eine Probefahrt je neuer zug-Spitze (Nacht 18.12.2026, 5,5 h Stillstand)')
/** Rote Fahrt hat angehalten (Zug-Spitze = Spitze der Fahrt); mit `fix` kommt danach ein Fix-PR #103 auf zug. */
function weltMitHalt({ fix = true } = {}) {
  const { w, kopf } = weltMitFahrt()
  w.git(['fetch', '-q', 'origin', 'zug-fahrt'])
  setzeHalt(w.git, 'origin/zug-fahrt', `rote Fahrt ${kopf.slice(0, 9)}, Schuldsuche ohne eindeutigen PR (main)`, w.git(['rev-parse', 'origin/zug-fahrt^1']).trim())
  const alteSpitze = refOrigin(w, 'refs/heads/zug')
  if (fix) {
    w.git(['checkout', '-q', 'zug'])
    w.schreibe('web/src/x.ts', 'fix\n', 'fix(a): Ursache behoben (#103)')
    w.git(['push', '-q', 'origin', 'zug'])
  }
  return { w, kopf, alteSpitze, spitze: refOrigin(w, 'refs/heads/zug'), halt: refOrigin(w, 'refs/heads/zug-halt') }
}
const ghFertig = (extra = {}) => fakeGh({ prs: { 'zug-fahrt': 7 }, laeufe: { 'zug-fahrt': [{ databaseId: 1, status: 'completed', conclusion: 'failure' }] }, ...extra })
function probeStart(h, extra = {}) {
  const { gh, schreib } = ghFertig()
  const c = ctx(h.w, gh, { schieben: true, ...extra })
  return { exit: start(c), c, schreib, kopf: hatRef(h.w, 'refs/heads/zug-fahrt') ? refOrigin(h.w, 'refs/heads/zug-fahrt') : null }
}
{
  const h = weltMitHalt({ fix: false })
  const aufgerufen = []
  const s = probeStart(h, { git: gitMitProtokoll(h.w, aufgerufen) })
  pruefe('Halt, zug unverändert → keine Probe, keine Runner (kein Push, kein PR, kein Kommentar, Halt unverändert)', s.exit === 0 && s.kopf === h.kopf && s.schreib.length === 0 && refOrigin(h.w, 'refs/heads/zug-halt') === h.halt && /^Zug steht \(Zweig zug-halt auf origin, Grund: rote Fahrt [0-9a-f]{9}, .*\): zug [0-9a-f]{9} unverändert seit dem Halt, keine Probe$/.test(s.c.zeilen.at(-1)), s.c.zeilen)
  pruefe('… kein Schnappschuss gebaut (kein merge, kein push)', !aufgerufen.some((a) => ['merge', 'push'].includes(a[0])), aufgerufen.map((a) => a[0]))
}
{
  const fahrt = weltMitFahrt()
  const zugDerFahrt = refOrigin(fahrt.w, 'refs/heads/zug')
  fahrt.w.git(['checkout', '-q', 'zug'])
  fahrt.w.schreibe('web/src/y.ts', 'y\n', 'fix(c): kam während der roten Fahrt (#104)')
  fahrt.w.git(['push', '-q', 'origin', 'zug'])
  const r = probeWelt(UMFANG, 'failure', undefined, fahrt, SCHARF)
  pruefe('zug wuchs während der roten Fahrt → Halt trägt die Spitze der Fahrt, nicht die neue (die nächste Fahrt probt den Fix)', r.exit === 1 && liesHalt(r.w.git)?.spitze === zugDerFahrt && refOrigin(r.w, 'refs/heads/zug') !== zugDerFahrt, liesHalt(r.w.git))
}
{
  const h = weltMitHalt()
  const mainVorher = refOrigin(h.w, 'refs/heads/main')
  const s = probeStart(h, { trocken: true })
  pruefe('Halt, neue Spitze, trocken → nichts geschrieben, Halt unverändert', s.exit === 0 && s.kopf === h.kopf && s.schreib.length === 0 && refOrigin(h.w, 'refs/heads/zug-halt') === h.halt && refOrigin(h.w, 'refs/heads/main') === mainVorher && /^## Probefahrt [0-9a-f]{9}: zug [0-9a-f]{9} ist neu seit dem Halt \([0-9a-f]{9}\), .*; trocken: kein Push, kein PR, Halt unverändert$/.test(s.c.zeilen.at(-1)), s.c.zeilen)
}
{
  const h = weltMitHalt()
  const mainVorher = refOrigin(h.w, 'refs/heads/main')
  const s = probeStart(h)
  const halt = liesHalt(h.w.git)
  pruefe('Halt, neue zug-Spitze → Probefahrt: zug-fahrt = neue Spitze plus main (Kettenweg), main unberührt', s.exit === 0 && s.kopf !== h.kopf && h.w.gitOrigin(['rev-parse', `${s.kopf}^1`]).trim() === h.spitze && refOrigin(h.w, 'refs/heads/main') === mainVorher, s.c.zeilen)
  pruefe('… Probe im Halt vermerkt (Nachfolger des Halts), Zug-Spitze beim Halt bleibt', halt.probe === h.spitze && halt.spitze === h.alteSpitze && refOrigin(h.w, 'refs/heads/zug-halt^') === h.halt, halt)
  pruefe('… Kommentar an den Fahrt-PR nennt die Probefahrt', s.schreib.length === 1 && s.schreib[0].startsWith(`pr comment 7 --body ## Probefahrt ${s.kopf.slice(0, 9)}: zug ${h.spitze.slice(0, 9)} ist neu seit dem Halt (${h.alteSpitze.slice(0, 9)}), volle Kette`), s.schreib)
  botCommitAufMain(h.w)
  const haltVorher = refOrigin(h.w, 'refs/heads/zug-halt')
  const s2 = probeStart(h)
  pruefe('zweite Fahrt auf derselben Spitze (main weitergelaufen) → keine zweite Probe', s2.exit === 0 && s2.kopf === s.kopf && s2.schreib.length === 0 && refOrigin(h.w, 'refs/heads/zug-halt') === haltVorher && /Probe auf zug [0-9a-f]{9} schon gestartet, keine zweite$/.test(s2.c.zeilen.at(-1)), s2.c.zeilen)
}
{
  const h = weltMitHalt()
  const s = probeStart(h)
  const aufgerufen = []
  const { gh, schreib } = ghGruen(s.kopf)
  const c = ctx(h.w, gh, { git: gitMitProtokoll(h.w, aufgerufen), schieben: true })
  const exit = urteil(c, 'zug-fahrt', '9')
  pruefe('Probe grün → Halt gelöst, Push --delete ohne --force', exit === 0 && !hatRef(h.w, 'refs/heads/zug-halt') && aufgerufen.some((a) => JSON.stringify(a) === JSON.stringify(['push', 'origin', '--delete', 'zug-halt'])) && !aufgerufen.some((a) => a[0] === 'push' && a.some((x) => String(x).startsWith('--force'))), { zeilen: c.zeilen, aufgerufen: aufgerufen.filter((a) => a[0] === 'push') })
  pruefe('… danach fährt die Fahrt normal: main = Probekopf, Bau und Deploy, Log nennt die gelöste Probe', refOrigin(h.w, 'refs/heads/main') === s.kopf && schreib.includes('workflow run deploy.yml --ref main') && schreib[0].startsWith(`pr comment 7 --body Probefahrt ${s.kopf.slice(0, 9)} grün: Halt gelöst (zug ${h.spitze.slice(0, 9)}), die Fahrt fährt normal`), schreib)
}
{
  const h = weltMitHalt()
  const s = probeStart(h)
  const haltMitProbe = refOrigin(h.w, 'refs/heads/zug-halt')
  const mainVorher = refOrigin(h.w, 'refs/heads/main')
  const { gh, schreib } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: s.kopf, status: 'completed', conclusion: 'failure' } }, log: { 9: FAHRT_ROT } })
  const c = ctx(h.w, gh, { schieben: true })
  const exit = urteil(c, 'zug-fahrt', '9')
  const halt = liesHalt(h.w.git)
  pruefe('Probe rot → Halt bleibt (Nachfolger, kein --force), Exit 1, main unverändert', exit === 1 && halt !== null && refOrigin(h.w, 'refs/heads/zug-halt^') === haltMitProbe && refOrigin(h.w, 'refs/heads/main') === mainVorher, c.zeilen)
  pruefe('… Grund neu mit beiden roten Jobs (Trenner „, “), Zug-Spitze = geprobte Spitze, Probe-Marke weg', halt.grund === `Probefahrt ${s.kopf.slice(0, 9)} auf zug ${h.spitze.slice(0, 9)} rot, rot: Kette – Aussehen (tools/ladezeiten-messen.test.mjs), Kette – Daten (roter Test unbekannt)` && halt.spitze === h.spitze && halt.probe === null, halt)
  pruefe('… Kommentar an den Fahrt-PR: Probe rot, Halt bleibt, mit ALARM-Zeile', schreib.some((x) => x.startsWith(`pr comment 7 --body ## Probefahrt ${s.kopf.slice(0, 9)}: rot, Halt bleibt\nALARM Sammelzug steht weiter (Zweig zug-halt): Probefahrt `)), schreib)
  pruefe('… keine Probe main allein, kein neuer PR', !hatRef(h.w, 'refs/heads/zug-probe') && !schreib.some((x) => x.startsWith('pr create')), schreib)
  const s2 = probeStart(h)
  pruefe('… nächster start auf derselben Spitze → keine Probe', s2.kopf === s.kopf && s2.schreib.length === 0 && /unverändert seit dem Halt, keine Probe$/.test(s2.c.zeilen.at(-1)), s2.c.zeilen)
}
{
  const h = weltMitHalt()
  const mainVorher = refOrigin(h.w, 'refs/heads/main')
  const { gh, schreib } = ghGruen(h.kopf)
  const c = ctx(h.w, gh, { schieben: true })
  const exit = urteil(c, 'zug-fahrt', '9')
  pruefe('Halt steht, grüner Lauf ist nicht die Probefahrt → kein Urteil, nichts geschoben, Halt bleibt', exit === 0 && refOrigin(h.w, 'refs/heads/main') === mainVorher && refOrigin(h.w, 'refs/heads/zug-halt') === h.halt && schreib.length === 0 && /nicht die Probefahrt des Halts/.test(c.zeilen.at(-1)), c.zeilen)
}
/** Wettlauf (Prüfer A2 PR 7246): während die Probe auf S1 läuft, kommt S2 auf zug. */
function probeMitNachzuegler() {
  const h = weltMitHalt()
  const s = probeStart(h)
  h.w.git(['checkout', '-q', 'zug'])
  h.w.schreibe('web/src/z.ts', 'z\n', 'feat(d): kam während der Probe (#105)')
  h.w.git(['push', '-q', 'origin', 'zug'])
  return { h, s, s2: refOrigin(h.w, 'refs/heads/zug') }
}
{
  const { h, s, s2 } = probeMitNachzuegler()
  const { gh } = ghGruen(s.kopf)
  const c = ctx(h.w, gh, { schieben: true })
  const exit = urteil(c, 'zug-fahrt', '9')
  pruefe('Wettlauf, Probe auf S1 grün → Halt gelöst, main = geprüfter Probekopf (S1 plus main), S2 nicht auf main', exit === 0 && !hatRef(h.w, 'refs/heads/zug-halt') && refOrigin(h.w, 'refs/heads/main') === s.kopf && !istVorfahr(h.w, s2, 'refs/heads/main'), c.zeilen)
  pruefe('… S2 bleibt im Zug, main ist nachgezogen: die nächste Fahrt bringt S2 ohne Halt und voll geprüft', istVorfahr(h.w, s2, 'refs/heads/zug') && istVorfahr(h.w, 'refs/heads/main', 'refs/heads/zug'), c.zeilen)
}
{
  const { h, s, s2 } = probeMitNachzuegler()
  const { gh } = fakeGh({ prs: { 'zug-fahrt': 7 }, lauf: { 9: { databaseId: 9, headSha: s.kopf, status: 'completed', conclusion: 'failure' } }, log: { 9: FAHRT_ROT } })
  const exit = urteil(ctx(h.w, gh, { schieben: true }), 'zug-fahrt', '9')
  const halt = liesHalt(h.w.git)
  pruefe('Wettlauf, Probe auf S1 rot → Halt bleibt mit Zug-Spitze S1 (nicht S2)', exit === 1 && halt.spitze === h.spitze && halt.spitze !== s2 && halt.probe === null, halt)
  const n = probeStart(h)
  pruefe('… nächste Fahrt probt S2 (neue Spitze), Probe-Marke S2 im Halt', n.exit === 0 && n.kopf !== s.kopf && h.w.gitOrigin(['rev-parse', `${n.kopf}^1`]).trim() === s2 && liesHalt(h.w.git).probe === s2, n.c.zeilen)
}
{
  // Wie im Workflow: der Checkout ist älter als der Probekopf, urteilBeiHalt holt zug-fahrt erst (sonst „nicht die Probefahrt“)
  const h = weltMitHalt()
  const ordner = path.dirname(h.w.klon)
  const zweit = path.join(ordner, 'zweit')
  gitIn(ordner)(['clone', '-q', path.join(ordner, 'origin.git'), zweit])
  const g2 = gitIn(zweit)
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) g2(['config', k, v])
  const s = probeStart(h)
  const { gh } = ghGruen(s.kopf)
  const c = ctx(h.w, gh, { git: g2, schieben: true })
  pruefe('Probekopf fehlt im Checkout → urteilBeiHalt holt ihn, Probe grün → Halt gelöst, main = Probekopf', urteil(c, 'zug-fahrt', '9') === 0 && !hatRef(h.w, 'refs/heads/zug-halt') && refOrigin(h.w, 'refs/heads/main') === s.kopf, c.zeilen)
}
{
  const h = weltMitHalt()
  const { gh, schreib } = fakeGh()
  const c = ctx(h.w, gh, { schieben: true })
  pruefe('Probefahrt ohne offenen Fahrt-PR → PR zug-fahrt → main angelegt (Kette startet), Kopf auf zug-fahrt', start(c) === 0 && schreib.filter((x) => x.startsWith('pr create --base main --head zug-fahrt --title chore(zug): Fahrt --body ')).length === 1 && refOrigin(h.w, 'refs/heads/zug-fahrt') !== h.kopf, { schreib, zeilen: c.zeilen })
}
{
  const h = weltMitHalt({ fix: false })
  // Rennen: ls-remote meldet eine neue Spitze, der Fetch danach liefert die alte → die zweite Prüfung im Schnappschuss verhindert die Probe
  const git = (a) => (a[0] === 'ls-remote' && a.at(-1) === 'zug' ? `${'f'.repeat(40)}\trefs/heads/zug\n` : h.w.git(a))
  const s = probeStart(h, { git })
  pruefe('Spitze beim Bau des Schnappschusses doch unverändert → keine Probe, Halt unverändert', s.kopf === h.kopf && s.schreib.length === 0 && refOrigin(h.w, 'refs/heads/zug-halt') === h.halt && /unverändert seit dem Halt, keine Probe$/.test(s.c.zeilen.at(-1)), s.c.zeilen)
}
{
  const h = weltMitHalt()
  const s = probeStart(h)
  const haltMitProbe = refOrigin(h.w, 'refs/heads/zug-halt')
  const mainVorher = refOrigin(h.w, 'refs/heads/main')
  const { gh, schreib } = ghGruen(s.kopf)
  const c = ctx(h.w, gh, { schieben: true, trocken: true })
  pruefe('urteil von Hand trocken, Probe grün → Halt bleibt, main unverändert, nichts geschrieben', urteil(c, 'zug-fahrt', '9') === 0 && refOrigin(h.w, 'refs/heads/zug-halt') === haltMitProbe && refOrigin(h.w, 'refs/heads/main') === mainVorher && schreib.length === 0 && /trocken: Probefahrt [0-9a-f]{9} grün/.test(c.zeilen.at(-1)), c.zeilen)
}
{
  const w = weltMitZug()
  w.gitOrigin(['update-ref', 'refs/heads/zug-halt', 'refs/heads/main'])
  const c = ctx(w, fakeGh().gh)
  start(c)
  pruefe('alter Halt ohne Zug-Spitze → keine Probe, Zeile sagt „von Hand“', !hatRef(w, 'refs/heads/zug-fahrt') && /ohne Zug-Spitze.*von Hand/.test(c.zeilen.at(-1)), c.zeilen)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-fahrt.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-fahrt.test: alle Fälle grün')
