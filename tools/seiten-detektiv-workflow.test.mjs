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
  return [...fehler, ...bedienungVerstoesse(wf.jobs ?? {})]
}

/** Der Job „Seite bedienen“ und sein Weg ins Sammel-Issue: Reihenfolge, Exit-Weiche, Artefaktpaar. */
function bedienungVerstoesse({ bedienung, detektiv }) {
  if (!bedienung) return ['Job bedienung fehlt']
  const fehler = []
  const rechte = bedienung.permissions ?? {}
  if (Object.values(rechte).join() !== 'read') fehler.push('bedienung: nur contents: read')
  if (detektiv?.needs !== 'bedienung') fehler.push('detektiv: needs: bedienung fehlt')
  if (!String(detektiv?.if ?? '').includes('!cancelled()')) fehler.push('detektiv: läuft nach gescheiterter Bedienung nicht')
  const lauf = bedienung.steps.find((s) => String(s.run ?? '').includes('tools/seiten-bedienung.mjs'))
  if (!lauf || lauf.shell !== 'bash' || !/\[ "\$code" -gt 1 \]; then exit "\$code"/.test(lauf.run)) fehler.push('bedienung: Exit-Weiche (nur über 1 ist rot) fehlt')
  const datei = /--json "\$RUNNER_TEMP\/([\w.-]+)"/.exec(lauf?.run ?? '')?.[1]
  const hoch = bedienung.steps.find((s) => String(s.uses ?? '').startsWith('actions/upload-artifact'))?.with
  if (!datei || !String(hoch?.path ?? '').endsWith(`/${datei}`)) fehler.push('bedienung: Artefakt zeigt nicht auf die Ergebnisdatei')
  const holenStelle = detektiv?.steps.findIndex((s) => String(s.uses ?? '').startsWith('actions/download-artifact')) ?? -1
  const issueStelle = detektiv?.steps.findIndex((s) => String(s.run ?? '').includes('seiten-detektiv-melden.mjs issue')) ?? -1
  if (holenStelle < 0 || holenStelle > issueStelle) fehler.push('detektiv: Artefakt wird nicht vor dem Issue geholt')
  else if (detektiv.steps[holenStelle].with?.pattern !== hoch?.name) fehler.push('detektiv: Artefaktname passt nicht')
  if (!String(detektiv?.steps[issueStelle]?.run ?? '').includes(`"$RUNNER_TEMP/${datei}"`)) fehler.push('detektiv: Issue-Schritt bekommt die Datei nicht')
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
/** Jede Verstümmelung des neuen Jobs muss auffallen. */
const mutanten = [
  ['    needs: bedienung\n', '', /needs: bedienung fehlt/],
  ['    if: ${{ !cancelled() }}\n', '', /läuft nach gescheiterter Bedienung nicht/],
  ['-gt 1 ]', '-gt 0 ]', /Exit-Weiche/],
  ['      contents: read\n    runs-on', '      issues: write\n    runs-on', /nur contents: read/],
  ['          path: ${{ runner.temp }}/seiten-bedienung.json', '          path: ${{ runner.temp }}/anders.json', /Artefakt zeigt nicht/],
  ['          pattern: seiten-bedienung', '          pattern: anders', /Artefaktname passt nicht/],
  [' "$RUNNER_TEMP/seiten-bedienung.json" | tee', ' | tee', /Issue-Schritt bekommt die Datei nicht/],
  ['      - uses: actions/download-artifact@v4', '      - uses: actions/anderes@v4', /nicht vor dem Issue geholt/],
]
for (const [alt, neu, meldung] of mutanten) {
  assert.ok(echt.includes(alt), `Mutante greift: ${alt}`)
  assert.match(verstoesse(echt.replace(alt, () => neu)).join('\n'), meldung)
}
console.log('ok seiten-detektiv-workflow')
