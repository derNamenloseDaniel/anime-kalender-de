/**
 * Kulisse für die Tests der Grenzdateien bei der Abfahrt (tools/zug-abfahrt-ratschen.test.mjs, tools/zug-ratschen-alle.test.mjs): echtes git in einem
 * Wegwerf-Ordner. main trägt die echten Wächter samt Importen, der Zug zwei Unter-PRs, die Fahrt ist gestartet; danach senkt der „Bestandsbau“ auf main.
 * Pakete kommen aus dem Repo (Ersatz-`npm` im PATH), der Klon selbst hat keine: wie im Job von zug-fahrt.yml.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { istQuelle, verweise } from './abhaengigkeits-graph.mjs'
import { gitIn, start } from './zug-fahrt.mjs'

const REPO = path.resolve(import.meta.dirname, '..')
export const BAU = { name: 'github-actions[bot]', mail: '41898282+github-actions[bot]@users.noreply.github.com' }
export const BETREFF = 'chore(data): Bestand neu gebaut'
const PR_KOPF = 'c'.repeat(40)

/** Pakete des Repos statt `npm ci` (ohne Netz). */
export const paketeAusRepo = (ordner) => symlinkSync(path.join(REPO, 'node_modules'), path.join(ordner, 'node_modules'), 'dir')

const PATH = process.env.PATH
/**
 * Stellt ein Ersatz-`npm` aus `ordner` in den PATH: verweist auf die Pakete des Repos, `befehl` ersetzt das (z. B. `exit 1`). Rückgabe: { aufrufe, umgebung }, beide
 * lesen, was das Ersatz-`npm` notiert hat. Nur für Linux (Shell-Skript), wie der Job.
 */
export function npmErsatz(ordner, befehl = `ln -s '${path.join(REPO, 'node_modules')}' node_modules`) {
  mkdirSync(ordner, { recursive: true })
  writeFileSync(path.join(ordner, 'npm'), `#!/bin/sh\necho "$*" >> '${ordner}/aufrufe'\nenv > '${ordner}/umgebung'\n${befehl}\n`, { mode: 0o755 })
  process.env.PATH = `${ordner}${path.delimiter}${PATH}`
  const notiz = (name) => (existsSync(path.join(ordner, name)) ? readFileSync(path.join(ordner, name), 'utf8').trim().split('\n') : [])
  return { aufrufe: () => notiz('aufrufe'), umgebung: () => notiz('umgebung') }
}
/** Test nur unter Linux: gibt es hier keinen, endet er mit einer Zeile und Exit 0. */
export function nurLinux(test) {
  if (process.platform !== 'win32') return
  console.log(`${test}: übersprungen, npm und die Kulisse sind Shell-Skripte; der Job zug-fahrt.yml läuft auf Linux`)
  process.exit(0)
}

/** Dateien des Repos samt allem, was sie importieren. */
function mitImporten(start) {
  const gibtEs = (p) => existsSync(path.join(REPO, p)) && statSync(path.join(REPO, p)).isFile()
  const dateien = new Set(start)
  for (const p of dateien) if (istQuelle(p)) for (const z of verweise(p, readFileSync(path.join(REPO, p), 'utf8'), gibtEs)) dateien.add(z)
  return [...dateien]
}

/** gh-Attrappe: jeder Zug-Commit ist der Merge von PR #500 (Kette grün, Prüfer ok), Fahrt-PR #7, Kettenlauf 9 grün; merkt sich Kommentare und Starts. */
export function ghAttrappe(kopf = () => 'x') {
  const schreib = []
  const gh = (a) => {
    const [befehl, art] = a
    const pulls = befehl === 'api' && /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})\/pulls$/.exec(art)
    if (pulls) return JSON.stringify([{ number: 500, merge_commit_sha: pulls[1], merged_at: '2026-12-26T01:00:00Z', base: { ref: 'zug' } }])
    if (befehl === 'api') return '2026-12-26T00:10:00Z\n'
    if (befehl === 'pr' && art === 'view') {
      const statusCheckRollup = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: '2026-12-26T00:30:00Z' }]
      const comments = [{ author: { login: 'github-actions' }, createdAt: '2026-12-26T00:40:00Z', body: `**Prüfer-Review** für ${PR_KOPF.slice(0, 9)} - Urteil: **ok**` }]
      return JSON.stringify({ number: 500, isDraft: false, headRefOid: PR_KOPF, statusCheckRollup, comments })
    }
    if (befehl === 'pr' && art === 'list') return JSON.stringify(a.includes('zug-fahrt') ? [{ number: 7 }] : [])
    if (befehl === 'run' && art === 'view') return JSON.stringify({ databaseId: 9, workflowName: 'PR-Prüfkette', headBranch: 'zug-fahrt', headSha: kopf(), status: 'completed', conclusion: 'success', attempt: 1 })
    if (befehl === 'run' && art === 'list') return '[]'
    if ((befehl === 'pr' && art === 'comment') || (befehl === 'workflow' && art === 'run')) return void schreib.push(a.join(' ')) ?? ''
    throw new Error(`gh-Attrappe kennt nicht: ${a.join(' ')}`)
  }
  return { gh, schreib }
}

/**
 * Welt in `ordner`: main mit den Wächtern `waechter` und `basis` ({ Pfad: Inhalt } oder Funktion der kopierten Pfade), Zug mit `zug` in zwei Unter-PRs, Fahrt gestartet.
 * Rückgabe: git (Klon), klon, kopf (geprüfter Fahrt-Kopf), ref, inhalt(ref, datei), aufMain(dateien, optionen), pushes, zaehlend (git, das Pushes notiert).
 */
export function welt(ordner, { waechter, basis, zug }) {
  mkdirSync(ordner, { recursive: true })
  const klon = path.join(ordner, 'klon')
  gitIn(ordner)(['init', '-q', '--bare', '-b', 'main', 'origin.git'])
  gitIn(ordner)(['clone', '-q', 'origin.git', klon])
  const git = gitIn(klon)
  const origin = gitIn(path.join(ordner, 'origin.git'))
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  for (const [k, v] of [['user.name', 'anime-kalender-zug'], ['user.email', 'zug@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(['config', k, v])
  /** Dateien schreiben (null = löschen) und committen; `person` ist Verfasser, `einreicher` committet. */
  const commit = (dateien, text, person = { name: 'Mensch', mail: 'a@example.invalid' }, einreicher = person) => {
    for (const [datei, inhalt] of Object.entries(dateien)) {
      if (inhalt === null) rmSync(path.join(klon, datei))
      else {
        mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
        writeFileSync(path.join(klon, datei), inhalt)
      }
    }
    git(['add', '-A'])
    git(['-c', `user.name=${einreicher.name}`, '-c', `user.email=${einreicher.mail}`, 'commit', '-q', `--author=${person.name} <${person.mail}>`, '-m', text])
  }
  const kopiert = mitImporten(waechter)
  for (const p of kopiert) {
    mkdirSync(path.dirname(path.join(klon, p)), { recursive: true })
    copyFileSync(path.join(REPO, p), path.join(klon, p))
  }
  commit({ '.gitignore': 'node_modules\n', 'package.json': '{ "type": "module" }\n', 'package-lock.json': '{}\n', ...(typeof basis === 'function' ? basis(kopiert) : basis) }, 'Anfang')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'zug'])
  commit({ 'web/src/unter-pr.ts': 'export const x = 1\n' }, 'feat(a): Unter-PR (#101)')
  commit(zug, 'feat(b): Unter-PR (#102)')
  git(['push', '-q', 'origin', 'zug'])
  start({ gh: ghAttrappe().gh, git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-26T02:00:00Z') })
  const ref = (r) => origin(['rev-parse', r]).trim()
  const holeMainStand = () => {
    git(['fetch', '-q', 'origin', 'main'])
    git(['checkout', '-q', '-B', 'main', 'origin/main'])
  }
  /** Commit direkt auf main, ohne Angaben genau wie der Bestandsbau. `vorher`: läuft im Klon auf dem Stand von main, vor dem Commit. */
  const aufMain = (dateien, { text = BETREFF, person = BAU, einreicher = person, vorher = () => {} } = {}) => {
    holeMainStand()
    vorher()
    commit(dateien, text, person, einreicher)
    git(['push', '-q', 'origin', 'main'])
    return ref('refs/heads/main')
  }
  const pushes = []
  const zaehlend = (a) => {
    if (a[0] === 'push') pushes.push(a.join(' '))
    return git(a)
  }
  return { git, zaehlend, pushes, klon, kopf: ref('refs/heads/zug-fahrt'), ref, inhalt: (r, d) => origin(['show', `${r}:${d}`]), aufMain }
}
