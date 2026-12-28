/**
 * Squash-Nachzug für gestapelte PRs (N-222, Anlass N-211, PR 6614).
 *
 * Wird ein Basis-PR per Squash nach `zug` gemergt, wird jeder darauf gestapelte PR DIRTY: Die Konflikte bestehen nur aus dem eigenen
 * Diff gegen den Basisstand. Aufruf im Worktree des gestapelten Zweigs:
 *   node tools/stapel-nachzug.mjs --basis-pr <N> [--trocken] [--wurzel <ordner>]
 *
 * Ablauf: Kopf des Basis-PR per `gh api` REST (`pulls/<N>`: Zustand, `head.sha`, `merge_commit_sha`); eigener Diff = Kopf des Basis-PR
 * gegen HEAD; `origin/zug` wird normal eingemergt (`--no-commit --no-ff`). Eine Konfliktdatei, die im Squash-Commit des Basis-PR
 * byte-gleich zum Kopf des Basis-PR ist (nicht auf der Spitze von `origin/zug`: spätere PRs ändern dieselben Dateien), kommt nur vom
 * Squash: sie bekommt den Stand der Spitze von `origin/zug` und den eigenen Diff dieser Datei per `git apply --3way` aufgelegt; spätere
 * Änderungen anderer PRs an anderen Stellen bleiben dabei erhalten. Überlappt ein späterer PR die eigenen Zeilen, bleibt der Konflikt
 * stehen, ebenso jede Konfliktdatei, die schon im Squash vom Kopf abweicht; gemeldet als `Datei:Zeile` (Exit 1).
 * `--trocken` ändert nichts und zeigt nur den Plan. Kein Rebase, kein Force, kein Push, kein Commit: Das Werkzeug ändert nur den
 * Arbeitsstand; committen tut der Mensch oder Bauer. Exit 0: alles aufgelöst (oder nichts zu tun), 1: Konflikte bleiben, 2: Vorbedingung
 * verletzt oder Abbruch (der Arbeitsstand ist dann wieder wie vorher).
 * Nach dem Auflegen (nur wenn alles aufgelöst ist) prüft `ankerRot` aus `tools/mutationsanker.mjs` die Mutationslisten, die der eigene Diff
 * (Arbeitsstand gegen `origin/zug`) berührt oder als Ziel hat: ein toter Anker meldet `Mutationsanker: …` und endet mit Exit 1, der Merge
 * bleibt stehen; Abhilfe `node tools/mutationsanker.mjs --ankern`.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ankerRot } from './mutationsanker.mjs'

const FRIST = 120_000

/** Aufrufzeilen `--basis-pr <N> [--trocken] [--wurzel <ordner>]`; `fehler` nennt den ersten Verstoß. */
export function leseArgumente(argv) {
  const opt = { basisPr: null, trocken: false, wurzel: process.cwd(), fehler: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--trocken') opt.trocken = true
    else if (a === '--basis-pr') opt.basisPr = argv[++i] ?? ''
    else if (a === '--wurzel') opt.wurzel = argv[++i] ?? ''
    else opt.fehler = `unbekannte Angabe: ${a}`
  }
  if (!opt.fehler && !/^[1-9]\d*$/.test(opt.basisPr ?? '')) opt.fehler = '--basis-pr <Nummer> fehlt oder ist keine Zahl'
  if (!opt.fehler && !opt.wurzel) opt.fehler = '--wurzel braucht einen Ordner'
  return opt
}

/**
 * Wie wird eine Konfliktdatei behandelt? Nur wenn der Squash-Commit die Datei byte-gleich zum Kopf des Basis-PR trägt (gleiche
 * Blob-Kennung, nicht leer), kommt der Konflikt allein vom Squash und das Auflegen ist sicher; die Spitze von `origin/zug` zählt nicht,
 * denn spätere PRs ändern dieselben Dateien.
 */
export function klassifiziere({ kopfBlob, squashBlob }) {
  return squashBlob !== '' && squashBlob === kopfBlob ? 'auflegen' : 'konflikt'
}

/** Erste Konfliktmarke (1-basiert), 0 wenn keine (Binärdatei, Löschkonflikt). */
export function markerZeile(text) {
  const zeilen = String(text).split('\n')
  const i = zeilen.findIndex((z) => z.startsWith('<<<<<<< '))
  return i + 1
}

/** Namen aus der Ausgabe von `git merge-tree --write-tree --name-only`: erste Zeile ist der Baum, dann die Konfliktdateien bis zur Leerzeile. */
export function mergeTreeKonflikte(ausgabe) {
  const zeilen = String(ausgabe).split('\n').slice(1)
  const ende = zeilen.indexOf('')
  return (ende < 0 ? zeilen : zeilen.slice(0, ende)).filter(Boolean)
}

function gitFn(wurzel) {
  return (args, { input, erlaubt } = {}) => {
    try {
      return execFileSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', input, timeout: FRIST, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 64 << 20 })
    } catch (e) {
      if (erlaubt?.includes(e.status)) return String(e.stdout ?? '')
      throw new Error(`git ${args.join(' ')}: ${String(e.stderr || e.message).trim().split('\n')[0]}`)
    }
  }
}

function basisPrLesen(wurzel, nummer) {
  const roh = execFileSync('gh', ['api', `repos/{owner}/{repo}/pulls/${nummer}`], { cwd: wurzel, encoding: 'utf8', timeout: FRIST, windowsHide: true })
  const pr = JSON.parse(roh)
  return { gemergt: Boolean(pr.merged_at ?? pr.merged), kopf: pr.head?.sha ?? '', squash: pr.merge_commit_sha ?? '' }
}

/** Blob-Kennung von `ref:datei`, leer wenn die Datei dort fehlt. */
const blob = (git, ref, datei) => git(['rev-parse', '--verify', '-q', `${ref}:${datei}`], { erlaubt: [1] }).trim()

function vorbedingungen(git, opt, pr) {
  if (!pr.gemergt || !pr.squash) return `Basis-PR ${opt.basisPr} ist nicht gemergt (kein Squash-Commit): nichts nachzuziehen`
  if (!opt.trocken && git(['status', '--porcelain']).trim()) return 'Arbeitsstand nicht sauber: erst committen'
  if (git(['rev-parse', '--verify', '-q', 'MERGE_HEAD'], { erlaubt: [1] }).trim()) return 'ein Merge läuft schon'
  try {
    git(['merge-base', '--is-ancestor', pr.squash, 'origin/zug'])
  } catch {
    return `Squash-Commit ${pr.squash.slice(0, 9)} liegt nicht auf origin/zug (git fetch origin ohne Zweigliste?)`
  }
  try {
    git(['cat-file', '-e', `${pr.kopf}^{commit}`])
  } catch {
    return `Kopf ${pr.kopf.slice(0, 9)} des Basis-PR fehlt lokal (git fetch origin refs/pull/${opt.basisPr}/head)`
  }
  return null
}

/** Eigene Commits: nicht im Kopf des Basis-PR, nicht auf zug, und ohne Patch-Gleiches auf zug (`git cherry`). */
export function eigeneCommits(git, kopf) {
  const neu = git(['rev-list', '--no-merges', '--reverse', 'HEAD', `^${kopf}`, '^origin/zug']).split('\n').filter(Boolean)
  const offen = new Set(git(['cherry', 'origin/zug', 'HEAD']).split('\n').filter((z) => z.startsWith('+ ')).map((z) => z.slice(2)))
  return neu.filter((c) => offen.has(c))
}

/** Abschnitt der Ausgabe: Titel, dann je Eintrag eine eingerückte Zeile; leer: „Titel keine“. */
export function formatiere(titel, zeilen) {
  return `${titel}${zeilen.length ? `\n  ${zeilen.join('\n  ')}` : ' keine'}`
}

const berichte = (titel, zeilen) => console.log(formatiere(titel, zeilen))

function trockenLauf(git, opt, pr, commits) {
  const roh = git(['merge-tree', '--write-tree', '--name-only', 'origin/zug', 'HEAD'], { erlaubt: [1] })
  const konfliktDateien = mergeTreeKonflikte(roh)
  const plan = konfliktDateien.map((d) => ({ d, art: klassifiziere({ kopfBlob: blob(git, pr.kopf, d), squashBlob: blob(git, pr.squash, d) }) }))
  berichte('Eigene Commits:', commits.map((c) => c.slice(0, 9)))
  berichte('Konfliktdateien (Plan, trocken):', plan.map((p) => `${p.d}: ${p.art === 'auflegen' ? 'wird aufgelegt' : 'bleibt Konflikt'}`))
  return plan.some((p) => p.art === 'konflikt') ? 1 : 0
}

/** Legt den eigenen Diff der Datei auf die Spitze von `origin/zug`; true = sauber aufgelegt, false = ein späterer PR überlappt (Konfliktmarken stehen, Datei bleibt ungelöst). */
function auflegen(git, pr, datei) {
  const patch = git(['diff', '--no-renames', pr.kopf, 'HEAD', '--', datei])
  git(['checkout', 'origin/zug', '--', datei])
  try {
    git(['apply', '--3way', '-'], { input: patch })
  } catch (e) {
    if (git(['ls-files', '-u', '--', datei]).trim()) return false // `git apply --3way` meldet eine Überlappung mit Exit 1 und legt Konfliktstufen an
    throw e
  }
  return true
}

function echterLauf(git, opt, pr, commits) {
  git(['merge', '--no-commit', '--no-ff', 'origin/zug'], { erlaubt: [1] })
  const offen = git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean)
  const aufgelegt = []
  const bleiben = []
  try {
    for (const d of offen) {
      const art = klassifiziere({ kopfBlob: blob(git, pr.kopf, d), squashBlob: blob(git, pr.squash, d) })
      if (art === 'auflegen' && auflegen(git, pr, d)) aufgelegt.push(d)
      else bleiben.push(d)
    }
  } catch (e) {
    git(['merge', '--abort'], { erlaubt: [128] })
    console.error(`Abbruch, Arbeitsstand wie vorher: ${e.message}`)
    return 2
  }
  berichte('Eigene Commits:', commits.map((c) => c.slice(0, 9)))
  berichte('Eigener Diff aufgelegt:', aufgelegt)
  if (bleiben.length) {
    const stellen = bleiben.map((d) => `${d}:${markerZeile(leseDatei(opt.wurzel, d)) || '?'}`)
    berichte('Konflikt bleibt:', stellen)
    return 1
  }
  const rot = ankerBefunde(git, opt.wurzel)
  if (rot.length) {
    berichte('Aufgelegt, aber Mutationsanker tot:', rot)
    console.log('Tote oder falsch treffende Anker setzen (`node tools/mutationsanker.mjs --ankern`), dann prüfen, `git commit` (Merge-Commit) und normal pushen. Nichts committed.')
    return 1
  }
  console.log('Alles aufgelöst. Nichts committed: prüfen, dann `git commit` (Merge-Commit) und normal pushen.')
  return 0
}

/** Befunde (`Mutationsanker: …`) für die Listen, die der eigene Diff (Arbeitsstand gegen `origin/zug`) berührt; `ankerRot` liest relativ zum Arbeitsordner. */
function ankerBefunde(git, wurzel) {
  const dateien = git(['diff', '--name-only', '--no-renames', 'origin/zug']).split('\n').filter(Boolean)
  const vorher = process.cwd()
  process.chdir(wurzel)
  try {
    return ankerRot(dateien)
  } finally {
    process.chdir(vorher)
  }
}

function leseDatei(wurzel, datei) {
  try {
    return readFileSync(join(wurzel, datei), 'utf8')
  } catch {
    return ''
  }
}

/** Ablauf; Rückgabe ist der Exit-Code. */
export function nachzug(opt) {
  const git = gitFn(opt.wurzel)
  const pr = basisPrLesen(opt.wurzel, opt.basisPr)
  const grund = vorbedingungen(git, opt, pr)
  if (grund) {
    console.error(grund)
    return 2
  }
  if (isAncestor(git)) {
    console.log('origin/zug ist schon eingemergt: nichts zu tun')
    return 0
  }
  const commits = eigeneCommits(git, pr.kopf)
  return opt.trocken ? trockenLauf(git, opt, pr, commits) : echterLauf(git, opt, pr, commits)
}

function isAncestor(git) {
  try {
    git(['merge-base', '--is-ancestor', 'origin/zug', 'HEAD'])
    return true
  } catch {
    return false
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const opt = leseArgumente(process.argv.slice(2))
  if (opt.fehler) {
    console.error(`${opt.fehler}\nAufruf: node tools/stapel-nachzug.mjs --basis-pr <N> [--trocken]`)
    process.exit(2)
  }
  try {
    process.exit(nachzug(opt))
  } catch (e) {
    console.error(`stapel-nachzug: ${e.message}`)
    process.exit(2)
  }
}
