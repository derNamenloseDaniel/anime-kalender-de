/**
 * Schneller Weg der Fahrt (tools/zug-fahrt.mjs start → waehleWeg/schnelleFahrt, Entscheidung fahrtWeg in tools/zug.mjs; Daniel 07.12.2026) gegen echtes git
 * (Wegwerf-Repos unter os.tmpdir) mit einer gh-Attrappe, die jeden Schreibaufruf mitschreibt. Je Bedingung ein Fall, in dem nur sie entscheidet:
 * (a) Baum der zug-Spitze = Kopf des dort gemergten PR mit grüner Kette, (b) main bringt nur Pfade der Datenläufe; dazu „Code-Pfad auf main“ → Kettenweg.
 * Erwartete Zeilen, Zweige und Befehle stehen fest hier, nicht aus dem Modul.
 */
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gitIn, main, start } from './zug-fahrt.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-schnell-test-'))
let zaehler = 0
delete process.env.GITHUB_STEP_SUMMARY

/**
 * Welt: main mit Schalter (`schalter`), PR #101 (Kopf auf refs/pull/101/head) als Squash-Commit auf zug, danach main mit einem Bot-Datencommit weiter.
 * `zugExtra`: zusätzliche Datei nur in der Squash-Spitze (Baum ≠ PR-Kopf); `mainDateien`: was main nach dem Zug bekommt.
 */
function welt({ schalter = true, zugExtra = false, basisDateien = {}, mainDateien = { 'data/youtube-kauf.json': '{}\n', 'public/data/x.json': '[]\n' } } = {}) {
  const ordner = path.join(wurzel, `w${++zaehler}`)
  mkdirSync(ordner)
  const origin = path.join(ordner, 'origin.git')
  const klon = path.join(ordner, 'klon')
  gitIn(ordner)(['init', '-q', '--bare', '-b', 'main', origin])
  gitIn(ordner)(['clone', '-q', origin, klon])
  const git = gitIn(klon)
  for (const [k, v] of [['user.name', 'Test'], ['user.email', 'test@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(['config', k, v])
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  const schreibe = (dateien, text) => {
    for (const [datei, inhalt] of Object.entries(dateien)) {
      mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
      writeFileSync(path.join(klon, datei), inhalt)
      git(['add', datei])
    }
    git(['commit', '-q', '-m', text])
    return git(['rev-parse', 'HEAD']).trim()
  }
  schreibe({ 'start.txt': 'a\n', ...basisDateien, ...(schalter ? { 'tools/zug-aktiv.json': '{ "aktiv": true }\n' } : {}) }, 'Anfang')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'pr101'])
  const kopf = schreibe({ 'web/src/x.ts': 'x\n' }, 'feat(a): Änderung im Unter-PR')
  git(['push', '-q', 'origin', `${kopf}:refs/pull/101/head`])
  if (zugExtra) schreibe({ 'web/src/fremd.ts': 'f\n' }, 'zweiter Stand')
  const spitze = git(['commit-tree', 'HEAD^{tree}', '-p', 'origin/main', '-m', 'feat(a): erster Unter-PR (#101)']).trim()
  git(['push', '-q', 'origin', `${spitze}:refs/heads/zug`])
  git(['checkout', '-q', 'main'])
  schreibe(mainDateien, 'chore(data): Sendezeiten gesammelt')
  git(['push', '-q', 'origin', 'main'])
  const ref = (r) => {
    try {
      return gitIn(origin)(['rev-parse', '--verify', '-q', r]).trim()
    } catch {
      return ''
    }
  }
  return { git, kopf, spitze, ref, klon }
}

// Herkunft (tools/zug-herkunft.mjs) wie in zug-fahrt.test.mjs: PR #101 auf zug, Kette grün, Prüfer ok auf dem (gedachten) Kopf HERKUNFT_KOPF.
const HERKUNFT_KOPF = 'c'.repeat(40)
const HERKUNFT_PR = {
  number: 101,
  isDraft: false,
  headRefOid: HERKUNFT_KOPF,
  statusCheckRollup: [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: '2026-12-07T09:20:00Z' }],
  comments: [{ author: { login: 'github-actions' }, createdAt: '2026-12-07T09:30:00Z', body: `**Prüfer-Review** für ${HERKUNFT_KOPF.slice(0, 9)} - Urteil: **ok**` }],
}
const LAUF_OK = (kopf, id = 77, conclusion = 'success') => ({ databaseId: id, headSha: kopf, status: 'completed', conclusion, workflowName: 'PR-Prüfkette' })

/** gh-Attrappe: `laeufe` = Antwort auf `run list --commit`; `pullsWirft`: Abruffehler beim PR des Commits; Schreibaufrufe landen in `schreib`. */
function fakeGh(w, { laeufe = [LAUF_OK(w.kopf)], pullsWirft = false, prOffen = null } = {}) {
  const schreib = []
  const abrufe = []
  const gh = (args) => {
    const [a, b] = args
    const opt = (n) => args[args.indexOf(n) + 1]
    abrufe.push(args.join(' '))
    const pulls = a === 'api' ? /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})\/pulls$/.exec(args[1]) : null
    if (pulls) {
      if (pullsWirft) throw new Error('HTTP 502: commits/pulls')
      return JSON.stringify([{ number: 101, merge_commit_sha: pulls[1], merged_at: '2026-12-07T09:40:00Z', base: { ref: 'zug' }, head: { sha: w.kopf } }])
    }
    if (a === 'api' && args[1] === `repos/{owner}/{repo}/commits/${HERKUNFT_KOPF}`) return '2026-12-07T09:00:00Z\n'
    if (a === 'pr' && b === 'view' && args[2] === '101') return JSON.stringify(HERKUNFT_PR)
    if (a === 'pr' && b === 'list') return JSON.stringify(opt('--head') === 'zug-fahrt' && prOffen !== null ? [{ number: prOffen }] : [])
    if (a === 'run' && b === 'list' && args.includes('--commit')) return JSON.stringify(opt('--commit') === w.kopf ? laeufe : [])
    if (a === 'run' && b === 'list') return JSON.stringify([])
    if ((a === 'pr' && ['create', 'comment'].includes(b)) || (a === 'workflow' && b === 'run')) {
      schreib.push(args.join(' '))
      return ''
    }
    throw new Error(`gh-Attrappe kennt nicht: ${args.join(' ')}`)
  }
  return { gh, schreib, abrufe }
}
const ctx = (w, gh, extra = {}) => {
  const zeilen = []
  return { gh, git: w.git, melde: (z) => zeilen.push(z), zeilen, trocken: false, jetzt: new Date('2026-12-07T10:00:00Z'), ...extra }
}
const text = (c) => c.zeilen.join('\n')

console.log('schneller Weg: (a) und (b) erfüllt')
{
  const w = welt()
  const { gh, schreib } = fakeGh(w)
  const c = ctx(w, gh)
  const exit = start(c)
  const mainNeu = w.ref('refs/heads/main')
  pruefe('Exit 0', exit === 0, c.zeilen)
  pruefe('Weg schnell, mit Baum-Beleg (PR-Nummer, Lauf-ID) und Pfadliste im Log', /^Weg: schnell, ohne Kette/m.test(text(c)) && text(c).includes(`(a) Zug-Stand geprüft: Baum der zug-Spitze = Kopf ${w.kopf.slice(0, 9)} von #101, PR-Prüfkette grün (Lauf 77)`) && text(c).includes('(b) main bringt 2 Pfade, nur Pfade der Datenläufe: data/youtube-kauf.json, public/data/x.json'), c.zeilen)
  pruefe('main per Fast-Forward auf dem Schnappschuss: enthält Zug-Spitze und Bot-Commit, erster Elternteil = zug-Spitze', w.git(['rev-parse', `${mainNeu}^1`]).trim() === w.spitze && w.git(['log', '-1', '--format=%s', mainNeu]).trim() === "Merge branch 'main' into zug", mainNeu)
  pruefe('kein Push auf zug-fahrt, kein PR (also keine Kette)', w.ref('refs/heads/zug-fahrt') === '' && !schreib.some((s) => s.startsWith('pr create')), schreib)
  pruefe('danach Bau und Deploy, Nachzug: zug steht auf main', schreib.join('|') === 'workflow run bestand-bauen.yml --ref main|workflow run deploy.yml --ref main' && w.ref('refs/heads/zug') === mainNeu, { schreib, zeilen: c.zeilen })
  pruefe('Log nennt Schritt geschoben und die Herkunft', /^## Fahrt [0-9a-f]{9}: schneller Weg, Schritt geschoben/m.test(text(c)) && /^Herkunft: 2 Commits geprüft \(PR 1, main 1, Revert 0\)$/m.test(text(c)), c.zeilen)
}
{
  const w = welt()
  const { gh, schreib } = fakeGh(w, { prOffen: 7, laeufe: [LAUF_OK(w.kopf)] })
  const c = ctx(w, gh)
  start(c)
  pruefe('offener Fahrt-PR: Weg und Beleg als Kommentar an ihn', schreib.length === 3 && /^pr comment 7 --body ## Fahrt [0-9a-f]{9}: schneller Weg, Schritt geschoben.*\nWeg: schnell.*\n\(a\) Zug-Stand geprüft: .*Lauf 77.*\n\(b\) main bringt 2 Pfade/s.test(schreib[0]), schreib)
}
{
  const w = welt({ schalter: false })
  const mainVorher = w.ref('refs/heads/main')
  const { gh, schreib } = fakeGh(w)
  const c = ctx(w, gh)
  pruefe('Schalter aus: schneller Weg nur als Dry-Run, main und zug unverändert, nichts geschrieben', start(c) === 0 && /^Weg: schnell/m.test(text(c)) && /Dry-Run ok/.test(text(c)) && w.ref('refs/heads/main') === mainVorher && w.ref('refs/heads/zug') === w.spitze && w.ref('refs/heads/zug-fahrt') === '' && schreib.length === 0, { schreib, zeilen: c.zeilen })
}
{
  const w = welt()
  const mainVorher = w.ref('refs/heads/main')
  const { gh, schreib } = fakeGh(w)
  const c = ctx(w, gh, { trocken: true })
  pruefe('trocken: Weg gewählt und gemeldet, nichts geschrieben, main unverändert', start(c) === 0 && /^Weg: schnell/m.test(text(c)) && w.ref('refs/heads/main') === mainVorher && schreib.length === 0, { schreib, zeilen: c.zeilen })
}
{
  const w = welt()
  const aus = []
  const { gh, schreib } = fakeGh(w)
  // Uhr fest und gleich nach Mitternacht (Berlin): Dort stehen alle zwölf geplanten Fahrten aus, ein Start ohne `--takt` ist abgewiesen (01.01.2027, 23:05 UTC: Kette von #8826 daran rot).
  const exit = main(['start', '--auto', '--takt'], { gh, git: w.git, melde: (z) => aus.push(z), jetzt: new Date('2026-12-07T23:05:00Z') })
  pruefe('Wecker-Start (start --auto --takt, Schalter an) fährt den schnellen Weg scharf', exit === 0 && aus.some((z) => z.startsWith('Weg: schnell')) && schreib.includes('workflow run deploy.yml --ref main') && w.ref('refs/heads/zug') === w.ref('refs/heads/main'), { aus, schreib })
}

console.log('Kettenweg: je Bedingung ein Fall, in dem nur sie fehlt')
/** Kettenweg erkannt: zug-fahrt gepusht, PR angelegt, Weg-Zeile mit `grund` im Log. */
function kettenweg(name, w, ghOpt, grund) {
  const mainVorher = w.ref('refs/heads/main')
  const { gh, schreib } = fakeGh(w, ghOpt)
  const c = ctx(w, gh)
  const exit = start(c)
  pruefe(`${name} → Kettenweg (zug-fahrt gepusht, PR angelegt, main unverändert)`, exit === 0 && w.ref('refs/heads/zug-fahrt') !== '' && schreib.some((s) => s.startsWith('pr create --base main --head zug-fahrt')) && w.ref('refs/heads/main') === mainVorher, { schreib, zeilen: c.zeilen })
  pruefe(`${name} → Grund im Log`, /^Weg: Kette \(volle PR-Prüfkette auf dem Fahrt-PR\)$/m.test(text(c)) && grund.test(text(c)), c.zeilen)
}
{
  const w = welt({ zugExtra: true })
  kettenweg('(a) Baum der zug-Spitze ≠ PR-Kopf', w, {}, new RegExp(`^\\(a\\) Zug-Stand nicht belegt: Baum der zug-Spitze ungleich Kopf ${w.kopf.slice(0, 9)} von #101 \\(der PR enthielt die zug-Spitze nicht\\)$`, 'm'))
}
{
  const w = welt()
  kettenweg('(a) jüngster Kettenlauf auf dem Kopf rot', w, { laeufe: [LAUF_OK(w.kopf, 78, 'failure'), LAUF_OK(w.kopf, 77)] }, new RegExp(`^\\(a\\) Zug-Stand nicht belegt: jüngster Lauf 78 auf dem Kopf ${w.kopf.slice(0, 9)} von #101: completed/failure$`, 'm'))
}
{
  const w = welt()
  kettenweg('(a) kein Kettenlauf auf dem Kopf', w, { laeufe: [] }, /^\(a\) Zug-Stand nicht belegt: kein Lauf PR-Prüfkette auf dem Kopf [0-9a-f]{9} von #101$/m)
}
{
  const w = welt()
  kettenweg('(a) Abruffehler beim PR der Spitze (fail closed)', w, { pullsWirft: true }, /^\(a\) Zug-Stand nicht belegt: Beleg nicht lesbar: HTTP 502: commits\/pulls$/m)
}
{
  const w = welt({ mainDateien: { 'data/youtube-kauf.json': '{}\n', 'web/src/y.ts': 'y\n' } })
  kettenweg('(b) Code-Pfad auf main (web/src/y.ts)', w, {}, /^\(b\) main bringt 2 Pfade, nicht nur Datenläufe, 1 andere Pfade: web\/src\/y\.ts$/m)
}
{
  // Umbenennung web/src/alt.ts (schon in der zug-Spitze) → public/data/alt.ts auf main: mit Umbenennungserkennung nennte git nur den neuen (Daten-)Pfad.
  // web/src/bleibt.ts verhindert, dass der Merge web/src/ als ganzen Ordner umbenannt sieht (sonst Konflikt mit dem Unter-PR).
  const w = welt({ basisDateien: { 'web/src/alt.ts': 'export const langer = "Inhalt, damit git die Umbenennung erkennt"\n'.repeat(5), 'web/src/bleibt.ts': 'b\n' } })
  mkdirSync(path.join(w.klon, 'public/data'), { recursive: true })
  w.git(['mv', 'web/src/alt.ts', 'public/data/alt.ts'])
  w.git(['commit', '-q', '-m', 'chore(data): verschoben'])
  w.git(['push', '-q', 'origin', 'main'])
  kettenweg('(b) Umbenennung aus Code-Pfad in den Datenordner zählt beide Pfade', w, {}, /^\(b\) main bringt 4 Pfade, nicht nur Datenläufe, 1 andere Pfade: web\/src\/alt\.ts$/m)
}
{
  const w = welt({ mainDateien: { 'tools/umfang-grenzen.json': '{}\n' } })
  kettenweg('(b) Ratschen-Grenze auf main (vom Bestandsbau geschrieben, aber kettenweit)', w, {}, /^\(b\) main bringt 1 Pfade, nicht nur Datenläufe, 1 andere Pfade: tools\/umfang-grenzen\.json$/m)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-fahrt-schnell.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-fahrt-schnell.test: alle Fälle grün')
