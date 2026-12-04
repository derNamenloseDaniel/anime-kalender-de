/**
 * Fester Merge-Weg des Dirigenten (E142, 04.12.2026): Kopf merken, `pr-nachrechnen.mjs` (Prüfer-ok, Zug-Tor, Mergebarkeit), dann
 * Squash-Merge mit „<Titel> (#<PR>)“ nur auf genau diesem Kopf. Ein eigener Aufruf, damit eine enge Freigabe im Auto-Modus greift;
 * vorher sperrte der Filter dieselbe Befehlskette mal und mal nicht (18:45 gesperrt, 19:57 durchgelaufen).
 * Aufruf: node tools/pr-mergen.mjs <PR>   Exit 2: Aufruf falsch; sonst der Exit des gescheiterten Schritts.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/** PR-Nummer aus den Argumenten oder null. */
export function prNummer(argv) {
  return argv.length === 1 && /^[1-9]\d{0,6}$/.test(argv[0]) ? argv[0] : null
}

/** Die Argumente für `gh pr merge`; ohne Kopf-SHA (40 hex) gibt es keinen Merge. */
export function mergeArgumente(nr, titel, kopf) {
  if (!/^[0-9a-f]{40}$/.test(kopf)) throw new Error(`Kopf ${kopf} ist kein voller SHA`)
  return ['pr', 'merge', nr, '--squash', '--subject', `${titel} (#${nr})`, '--match-head-commit', kopf]
}

function main() {
  const nr = prNummer(process.argv.slice(2))
  if (!nr) { console.error('Aufruf: node tools/pr-mergen.mjs <PR>'); process.exit(2) }
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' }).trim()
  const kopf = gh('pr', 'view', nr, '--json', 'headRefOid', '-q', '.headRefOid')
  const nach = spawnSync(process.execPath, ['tools/pr-nachrechnen.mjs', nr], { stdio: 'inherit' })
  if (nach.status !== 0) process.exit(nach.status ?? 1)
  const titel = gh('pr', 'view', nr, '--json', 'title', '-q', '.title')
  const merge = spawnSync('gh', mergeArgumente(nr, titel, kopf), { stdio: 'inherit' })
  process.exit(merge.status ?? 1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
