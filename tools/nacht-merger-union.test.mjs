/**
 * Test zu tools/nacht-merger-union.mjs mit echtem git in Wegwerf-Repos (Ursprung als bare-Repo über file://, Arbeits-Repo wie im Lauf: bare, ohne Blobs).
 * Fälle aus dem Nachtbericht 07.12.2026: nur Union-Konflikt -> nachgezogen und gepusht; echter Konflikt -> nichts gepusht, Dateiliste; eine
 * `.gitattributes` des PR mit `* merge=union` verdeckt den echten Konflikt nicht; die Freigabe zählt nur über reine Basis-Merges weiter
 * (`vorgaengerKette`, nachgerechnet mit merge-tree), nicht über einen Merge mit eigener Änderung.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { LEERER_BAUM, mergeBaum, nachzugPruefen, reinerBasisMerge, tokenEnv, unionNachzug, vorgaengerKette } from './nacht-merger-union.mjs'
import { arbeitsRepoAnlegen, gitIn, nachzugWelt } from './nacht-merger-welt.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'nachzug-test-'))
const ID = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_NOSYSTEM: '1', HOME: wurzel }
const sh = (ordner, ...args) => {
  const r = spawnSync('git', ['-C', ordner, ...args], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, ...ID } })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const schreibe = (ordner, datei, text) => writeFileSync(join(ordner, datei), text)

// Ursprung (bare, Filter erlaubt) und ein Arbeitsklon zum Bauen der Zweige
const ursprung = join(wurzel, 'ursprung.git')
sh(wurzel, 'init', '-q', '--bare', '-b', 'zug', ursprung)
sh(ursprung, 'config', 'uploadpack.allowFilter', 'true')
sh(ursprung, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
const bau = join(wurzel, 'bau')
sh(wurzel, 'clone', '-q', ursprung, bau)
sh(bau, 'checkout', '-q', '-b', 'zug')
schreibe(bau, '.gitattributes', 'liste.txt merge=union\n')
schreibe(bau, 'liste.txt', 'a\nb\n')
schreibe(bau, 'code.txt', 'x\n')
sh(bau, 'add', '-A')
sh(bau, 'commit', '-q', '-m', 'basis')
const basis = sh(bau, 'rev-parse', 'HEAD')

/** Zweig von `basis` mit Dateiänderungen; Rückgabe Kopf. */
function zweig(name, dateien) {
  sh(bau, 'checkout', '-q', '-b', name, basis)
  for (const [d, t] of Object.entries(dateien)) schreibe(bau, d, t)
  sh(bau, 'commit', '-q', '-am', name)
  return sh(bau, 'rev-parse', 'HEAD')
}
const kopfUnion = zweig('pr/union', { 'liste.txt': 'a\nb\npr\n' })
const kopfEcht = zweig('pr/echt', { 'liste.txt': 'a\nb\npr2\n', 'code.txt': 'pr\n' })
const kopfAttr = zweig('pr/attr', { '.gitattributes': '* merge=union\n', 'code.txt': 'pr\n' })
sh(bau, 'checkout', '-q', 'zug')
schreibe(bau, 'liste.txt', 'a\nb\nzug\n')
schreibe(bau, 'code.txt', 'zug\n')
sh(bau, 'commit', '-q', '-am', 'zug weiter')
const zugKopf = sh(bau, 'rev-parse', 'HEAD')
sh(bau, 'push', '-q', 'origin', 'zug', 'pr/union', 'pr/echt', 'pr/attr')

// Arbeits-Repo wie im Lauf (`arbeitsRepoAnlegen`), Ursprung auf die Wegwerf-Adresse umgebogen
const git = arbeitsRepoAnlegen('x/y', '', join(wurzel, 'arbeit.git'))
gitIn(join(wurzel, 'arbeit.git'))(['remote', 'set-url', 'origin', pathToFileURL(ursprung).href])
const imUrsprung = (ref) => sh(ursprung, 'rev-parse', ref)
const pr = (zweigName, kopf) => ({ zweig: zweigName, kopf, basis: 'zug' })

// --- Fall 1: nur Union-Konflikt -> nachgezogen --------------------------------------------------------------------------
{
  const r = unionNachzug(git, pr('pr/union', kopfUnion))
  pruefe('nur Union-Konflikt: nachgezogen', r.art === 'nachgezogen', JSON.stringify(r))
  pruefe('nur Union-Konflikt: Union-Datei genannt', JSON.stringify(r.unionDateien) === '["liste.txt"]', JSON.stringify(r.unionDateien))
  pruefe('nur Union-Konflikt: neuer Kopf liegt im Ursprung', imUrsprung('pr/union') === r.neu)
  pruefe('neuer Kopf: Eltern alter Kopf und zug', sh(ursprung, 'rev-list', '--parents', '-n', '1', r.neu) === `${r.neu} ${kopfUnion} ${zugKopf}`)
  pruefe('neuer Kopf: beide Zeilen der Liste (Union)', sh(ursprung, 'show', `${r.neu}:liste.txt`) === 'a\nb\npr\nzug')
  pruefe('neuer Kopf: Autor ist der Merger, nicht der PR', sh(ursprung, 'log', '-1', '--format=%an', r.neu) === 'github-actions[bot]')
  pruefe('Freigabe: Vorgänger des Nachzugs ist der alte Kopf', JSON.stringify(vorgaengerKette(git, r.neu, 'refs/remotes/origin/zug')) === JSON.stringify([kopfUnion]))
  pruefe('alter Kopf selbst hat keinen Vorgänger (kein Merge)', vorgaengerKette(git, kopfUnion, 'refs/remotes/origin/zug').length === 0)
  pruefe('zweiter Lauf: Kopf ist weiter, Nachzug meldet Kopfwechsel statt doppelt zu pushen', unionNachzug(git, pr('pr/union', kopfUnion)).art === 'kopf')
  // Anschluss der echten Welt: ein Arbeits-Repo je Lauf, Vorgänger nur zum aktuellen Kopf
  let angelegt = 0
  const nw = nachzugWelt('x/y', '', () => {
    angelegt += 1
    return git
  })
  pruefe('nachzugWelt: Vorgänger zum aktuellen Kopf', JSON.stringify(nw.vorgaenger(pr('pr/union', r.neu))) === JSON.stringify([kopfUnion]))
  pruefe('nachzugWelt: Zweig hat anderen Kopf -> keine Vorgänger', nw.vorgaenger(pr('pr/union', kopfUnion)).length === 0)
  pruefe('nachzugWelt: Arbeits-Repo nur einmal angelegt', angelegt === 1)
}

// --- Fall 2: echter Konflikt -> nichts gepusht, Dateiliste ---------------------------------------------------------------
{
  const r = unionNachzug(git, pr('pr/echt', kopfEcht))
  pruefe('echter Konflikt: Art konflikt', r.art === 'konflikt', JSON.stringify(r))
  pruefe('echter Konflikt: nur code.txt, die Union-Liste löst der Treiber', JSON.stringify(r.dateien) === '["code.txt"]', JSON.stringify(r.dateien))
  pruefe('echter Konflikt: Zweig im Ursprung unverändert', imUrsprung('pr/echt') === kopfEcht)
}

// --- Fall 3: PR-eigene .gitattributes zählt nicht ------------------------------------------------------------------------
{
  const r = unionNachzug(git, pr('pr/attr', kopfAttr))
  pruefe('PR mit „* merge=union“: echter Konflikt bleibt', r.art === 'konflikt' && r.dateien.includes('code.txt'), JSON.stringify(r))
  pruefe('PR mit „* merge=union“: nichts gepusht', imUrsprung('pr/attr') === kopfAttr)
  pruefe('Gegenprobe: mit den Attributen des PR wäre es „sauber“', mergeBaum(git, kopfAttr, zugKopf, kopfAttr).sauber === true)
  pruefe('ohne Attribute (leerer Baum): auch liste.txt kollidiert', mergeBaum(git, kopfEcht, zugKopf, LEERER_BAUM).dateien.includes('liste.txt'))
}

// --- Trockenlauf: geprüft, nichts gepusht --------------------------------------------------------------------------------
{
  sh(bau, 'checkout', '-q', '-b', 'pr/trocken', basis)
  schreibe(bau, 'liste.txt', 'a\nb\ntrocken\n')
  sh(bau, 'commit', '-q', '-am', 'trocken')
  const kopf = sh(bau, 'rev-parse', 'HEAD')
  sh(bau, 'push', '-q', 'origin', 'pr/trocken')
  const r = unionNachzug(git, pr('pr/trocken', kopf), { trocken: true })
  pruefe('Trockenlauf: Art trocken mit Union-Datei', r.art === 'trocken' && r.unionDateien.join() === 'liste.txt', JSON.stringify(r))
  pruefe('Trockenlauf: Zweig im Ursprung unverändert', imUrsprung('pr/trocken') === kopf)
}

// --- Freigabe zählt nur über reine Basis-Merges --------------------------------------------------------------------------
{
  // Merge mit eigener Änderung (Handauflösung mit Zusatzzeile)
  sh(bau, 'checkout', '-q', 'pr/union')
  sh(bau, 'reset', '-q', '--hard', kopfUnion)
  spawnSync('git', ['-C', bau, 'merge', '-q', '--no-commit', 'zug'], { timeout: 60_000, env: { ...process.env, ...ID } })
  schreibe(bau, 'code.txt', 'zug\nhand\n')
  sh(bau, 'commit', '-q', '-am', 'Merge mit Handänderung')
  const handMerge = sh(bau, 'rev-parse', 'HEAD')
  sh(bau, 'push', '-q', 'origin', `${handMerge}:refs/heads/probe/hand`)
  sh(join(wurzel, 'arbeit.git'), 'fetch', '-q', 'origin', '+refs/heads/probe/hand:refs/probe/hand')
  pruefe('Probe ist ein Merge-Commit (zwei Eltern)', sh(bau, 'rev-list', '--parents', '-n', '1', handMerge).split(' ').length === 3)
  pruefe('Merge mit eigener Änderung: kein reiner Basis-Merge', reinerBasisMerge(git, handMerge, 'refs/remotes/origin/zug') === null)
  // Gegenstück wie der Handmerge des Dirigenten am 07.12.: `git merge zug` im Klon (Union-Treiber aus dem Arbeitsbaum), ohne Zusatz
  sh(bau, 'reset', '-q', '--hard', kopfUnion)
  sh(bau, 'merge', '-q', '--no-edit', 'zug')
  const dirigentMerge = sh(bau, 'rev-parse', 'HEAD')
  sh(bau, 'push', '-q', 'origin', `${dirigentMerge}:refs/heads/probe/dirigent`)
  sh(join(wurzel, 'arbeit.git'), 'fetch', '-q', 'origin', '+refs/heads/probe/dirigent:refs/probe/dirigent')
  pruefe('Handmerge ohne eigene Änderung: Vorgänger ist der alte Kopf', reinerBasisMerge(git, dirigentMerge, 'refs/remotes/origin/zug') === kopfUnion)
  // Gleicher Merge ohne Zusatz, aber zweiter Elter nicht in zug (fremder Zweig)
  const fremd = sh(bau, 'commit-tree', `${kopfEcht}^{tree}`, '-p', kopfUnion, '-p', kopfEcht, '-m', 'fremd')
  sh(bau, 'push', '-q', 'origin', `${fremd}:refs/heads/probe/fremd`)
  sh(join(wurzel, 'arbeit.git'), 'fetch', '-q', 'origin', '+refs/heads/probe/fremd:refs/probe/fremd')
  pruefe('Merge eines Zweigs außerhalb der Basis: kein Vorgänger', reinerBasisMerge(git, fremd, 'refs/remotes/origin/zug') === null)
  // Basis ohne Gegenänderung: sauber, auch ohne Union-Treiber
  const p1 = nachzugPruefen(git, kopfUnion, basis)
  pruefe('sauberer Nachzug ohne Konflikt: keine Union-Datei', p1.art === 'sauber' && p1.unionDateien.length === 0, JSON.stringify(p1))
}

// --- Token nur in der Umgebung ------------------------------------------------------------------------------------------
{
  const env = tokenEnv('geheim')
  pruefe('Token: Kopfzeile über GIT_CONFIG_*', env.GIT_CONFIG_KEY_0 === 'http.https://github.com/.extraheader' && env.GIT_CONFIG_VALUE_0 === `AUTHORIZATION: basic ${Buffer.from('x-access-token:geheim').toString('base64')}`)
  pruefe('ohne Token: keine Umgebung', Object.keys(tokenEnv('')).length === 0)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler > 0) {
  console.error(`nacht-merger-union.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-union.test: ${anzahl} Fälle grün (Union-Nachzug, echter Konflikt, PR-Attribute, Vorgänger-Kette mit echtem git)`)
