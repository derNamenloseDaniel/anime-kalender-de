/**
 * Neu geschnittenen PR-Zweig mit Lease pushen (E142, 04.12.2026): z. B. Umbau und Verhalten nachträglich getrennt (Prüferauflage).
 * Ein eigener Aufruf, damit eine enge Freigabe im Auto-Modus greift; der rohe `git push --force-with-lease` wurde gesperrt.
 * Grenzen: nur Zweige mit Präfix aus PRAEFIXE (nie main, zug, daten/), alter Kopf als voller SHA, der Fernzweig muss genau dort stehen,
 * und zum Zweig gehört ein offener PR. Der Lease schützt zusätzlich gegen einen Push dazwischen.
 * Aufruf: node tools/zweig-neu-pushen.mjs <worktree> <zweig> <alter-sha>   Exit 2: Grenze verletzt; sonst der Exit von git push.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export const PRAEFIXE = ['fix/', 'feat/', 'refactor/', 'test/', 'docs/', 'chore/', 'perf/']

/** Grund, warum der Push nicht erlaubt ist, oder null. */
export function sperrGrund(zweig, alt) {
  if (!PRAEFIXE.some((p) => zweig.startsWith(p) && zweig.length > p.length)) return `Zweig ${zweig} hat kein erlaubtes Präfix (${PRAEFIXE.join(' ')})`
  if (!/^[A-Za-z0-9._/-]+$/.test(zweig) || zweig.includes('..')) return `Zweigname ${zweig} enthält unerlaubte Zeichen`
  if (!/^[0-9a-f]{40}$/.test(alt)) return `alter Kopf ${alt} ist kein voller SHA`
  return null
}

/** Grund aus dem Fernstand: Fernzweig muss auf `alt` stehen, ein offener PR muss dazu gehören. */
export function fernGrund(zweig, alt, fernKopf, offenePrKoepfe) {
  if (fernKopf !== alt) return `origin/${zweig} steht auf ${fernKopf || '(fehlt)'}, nicht auf ${alt}`
  if (!offenePrKoepfe.includes(alt)) return `kein offener PR mit Kopf ${alt} auf ${zweig}`
  return null
}

function main() {
  const [wt, zweig, alt] = process.argv.slice(2)
  if (!wt || !zweig || !alt) { console.error('Aufruf: node tools/zweig-neu-pushen.mjs <worktree> <zweig> <alter-sha>'); process.exit(2) }
  const stopp = (g) => { console.error(`✖ ${g}`); process.exit(2) }
  const g1 = sperrGrund(zweig, alt)
  if (g1) stopp(g1)
  const git = (...a) => execFileSync('git', ['-C', wt, ...a], { encoding: 'utf8' }).trim()
  const fern = git('ls-remote', 'origin', `refs/heads/${zweig}`).split(/\s+/)[0] ?? ''
  const koepfe = execFileSync('gh', ['pr', 'list', '--state', 'open', '--head', zweig, '--json', 'headRefOid', '-q', '.[].headRefOid'], { encoding: 'utf8' }).trim().split('\n')
  const g2 = fernGrund(zweig, alt, fern, koepfe)
  if (g2) stopp(g2)
  console.log(git('log', '--oneline', `${alt}..HEAD`))
  console.log(`Unterschied zum alten Kopf: ${git('diff', '--stat', alt, 'HEAD').split('\n').pop() || 'keiner (bitgleich)'}`)
  const push = spawnSync('git', ['-C', wt, 'push', `--force-with-lease=${zweig}:${alt}`, 'origin', `HEAD:${zweig}`], { stdio: 'inherit' })
  process.exit(push.status ?? 1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
