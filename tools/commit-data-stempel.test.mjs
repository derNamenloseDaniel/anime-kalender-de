/**
 * Führt nur die Stempel-Szenarien von `tools/commit-data-test.sh` aus (`NUR_STEMPEL=ja`, `tools/commit-data-test-stempel.sh`), damit
 * die PR-Kette die Verdrahtung in `tools/commit-data.sh` belegt: `commit-data.test.mjs` (ganzer Test, 2 Minuten) läuft nur nachts.
 */
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const lauf = spawnSync('bash', [join(tools, 'commit-data-test.sh')], { encoding: 'utf8', timeout: 240000, env: { ...process.env, NUR_STEMPEL: 'ja' } })
process.stdout.write(lauf.stdout ?? '')
process.stderr.write(lauf.stderr ?? '')
const szenarien = (lauf.stdout ?? '').split('\n').filter((z) => z.startsWith('Bestandsbau (BAU_LAUF=1)') || z.startsWith('Sammler-Lauf')).length
if (lauf.status === 0 && szenarien !== 4) {
  console.error(`commit-data-stempel: ${szenarien} statt 4 Szenarien gelaufen`)
  process.exit(1)
}
process.exit(lauf.status ?? 1)
