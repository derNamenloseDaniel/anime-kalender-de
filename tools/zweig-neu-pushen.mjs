/**
 * Neu geschnittenen PR-Zweig mit Lease pushen (E142, 04.12.2026): z. B. Umbau und Verhalten nachträglich getrennt (Prüferauflage).
 * Ein eigener Aufruf, damit eine enge Freigabe im Auto-Modus greift; der rohe `git push --force-with-lease` wurde gesperrt.
 * Grenzen: nur Zweige mit Präfix aus PRAEFIXE (nie main, zug, daten/), alter Kopf als voller SHA, der Fernzweig muss genau dort stehen,
 * und zum Zweig gehört ein offener PR aus diesem Repo (kein Fork). Der Lease schützt zusätzlich gegen einen Push dazwischen.
 * Aufruf: node tools/zweig-neu-pushen.mjs <worktree> <zweig> <alter-sha>   Exit 2: Grenze verletzt; sonst der Exit von git push.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export const PRAEFIXE = ['fix/', 'feat/', 'refactor/', 'test/', 'docs/', 'chore/', 'perf/']
const FRIST_MS = 60000

/** Grund, warum der Push nicht erlaubt ist, oder null. */
export function sperrGrund(zweig, alt) {
  if (!PRAEFIXE.some((p) => zweig.startsWith(p) && zweig.length > p.length)) return `Zweig ${zweig} hat kein erlaubtes Präfix (${PRAEFIXE.join(' ')})`
  if (!/^[A-Za-z0-9._/-]+$/.test(zweig) || zweig.includes('..')) return `Zweigname ${zweig} enthält unerlaubte Zeichen`
  if (!/^[0-9a-f]{40}$/.test(alt)) return `alter Kopf ${alt} ist kein voller SHA`
  return null
}

/** Grund aus dem Fernstand: Fernzweig muss auf `alt` stehen, ein offener PR aus diesem Repo (`{kopf, fork}`) muss dazu gehören. */
export function fernGrund(zweig, alt, fernKopf, offenePrs) {
  if (fernKopf !== alt) return `origin/${zweig} steht auf ${fernKopf || '(fehlt)'}, nicht auf ${alt}`
  if (!offenePrs.some((p) => p.kopf === alt && !p.fork)) return `kein offener PR aus diesem Repo mit Kopf ${alt} auf ${zweig}`
  return null
}

/** Die Argumente für den Push mit Lease. */
export const pushArgumente = (zweig, alt) => ['push', `--force-with-lease=${zweig}:${alt}`, 'origin', `HEAD:${zweig}`]

/** Ablauf ohne Prozesse: erst beide Gründe, dann `push(args)`; Rückgabe Exit-Code (2 = Grenze verletzt). */
export function ablauf(zweig, alt, { fernKopf, offenePrs, push, melde }) {
  const grund = sperrGrund(zweig, alt) ?? fernGrund(zweig, alt, fernKopf(), offenePrs())
  if (grund) { melde(`✖ ${grund}`); return 2 }
  return push(pushArgumente(zweig, alt))
}

function main() {
  const [wt, zweig, alt] = process.argv.slice(2)
  if (!wt || !zweig || !alt) { console.error('Aufruf: node tools/zweig-neu-pushen.mjs <worktree> <zweig> <alter-sha>'); process.exit(2) }
  const git = (...a) => execFileSync('git', ['-C', wt, ...a], { encoding: 'utf8', timeout: FRIST_MS }).trim()
  const exit = ablauf(zweig, alt, {
    fernKopf: () => git('ls-remote', 'origin', `refs/heads/${zweig}`).split(/\s+/)[0] ?? '',
    offenePrs: () => JSON.parse(execFileSync('gh', ['pr', 'list', '--state', 'open', '--head', zweig, '--json', 'headRefOid,isCrossRepository'], { encoding: 'utf8', timeout: FRIST_MS }))
      .map((p) => ({ kopf: p.headRefOid, fork: p.isCrossRepository })),
    push: (args) => {
      console.log(git('log', '--oneline', `${alt}..HEAD`))
      console.log(`Unterschied zum alten Kopf: ${git('diff', '--stat', alt, 'HEAD').split('\n').pop() || 'keiner (bitgleich)'}`)
      return spawnSync('git', ['-C', wt, ...args], { stdio: 'inherit', timeout: FRIST_MS }).status ?? 1
    },
    melde: (t) => console.error(t),
  })
  process.exit(exit)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
