/** Wächter für `.github/workflows/seiten-detektiv.yml` am geparsten YAML: Jeder Schritt mit `| tee` läuft in `shell: bash` (pipefail), sonst bliebe ein Absturz grün; kein App-Token. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import yaml from 'js-yaml'

/** Verstöße eines Workflow-Textes; leer = in Ordnung. */
export function verstoesse(text) {
  const wf = yaml.load(text)
  const fehler = []
  for (const [job, j] of Object.entries(wf.jobs ?? {})) {
    for (const [i, s] of (j.steps ?? []).entries()) {
      if (/\|\s*tee\b/.test(s.run ?? '') && s.shell !== 'bash') fehler.push(`${job}.steps.${i} (${s.name}): Pipe auf tee ohne shell: bash`)
      if (String(s.uses ?? '').includes('create-github-app-token')) fehler.push(`${job}.steps.${i}: App-Token (braucht TOKEN_JOBS, tools/app-token-sperre.mjs)`)
    }
  }
  if (wf.permissions?.contents !== 'read') fehler.push('contents muss read sein (kein Push ohne App-Token)')
  return fehler
}

const echt = readFileSync(new URL('../.github/workflows/seiten-detektiv.yml', import.meta.url), 'utf8')
assert.deepEqual(verstoesse(echt), [], 'der echte Workflow ist in Ordnung')

// Negativfälle
const ohneShell = echt.replace('        shell: bash\n        run: npx tsx', '        run: npx tsx')
assert.notEqual(ohneShell, echt, 'Mutante greift')
assert.match(verstoesse(ohneShell).join('\n'), /Rechnen\): Pipe auf tee ohne shell: bash/)
assert.match(verstoesse(echt.replace('        shell: bash\n        env:', '        env:')).join('\n'), /Sammel-Issue abgleichen\): Pipe auf tee/)
assert.match(verstoesse(echt.replace('      - uses: actions/checkout@v4', '      - uses: actions/create-github-app-token@v3\n      - uses: actions/checkout@v4')).join('\n'), /App-Token/)
assert.match(verstoesse(echt.replace('contents: read', 'contents: write')).join('\n'), /contents muss read sein/)
console.log('ok seiten-detektiv-workflow')
