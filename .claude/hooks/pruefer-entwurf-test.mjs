// Test für pruefer-entwurf.js: node .claude/hooks/pruefer-entwurf-test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { prNummer, setzeEntwurf } = createRequire(import.meta.url)('./pruefer-entwurf.js')
const agent = (subagent_type, prompt, tool_name = 'Agent') => ({ tool_name, tool_input: { subagent_type, prompt } })

assert.equal(prNummer(agent('pruefer', 'Prüfe PR 5769 gegen die Liste')), 5769)
assert.equal(prNummer(agent('pruefer', 'Prüfe #5769')), null, 'nur #N zählt nicht')
assert.equal(prNummer(agent('pruefer', 'Basis #5700 zuerst. Prüfe PR 5793')), 5793, 'Basis-#N ignoriert')
assert.equal(prNummer(agent('pruefer', 'Prüfe 5793, vgl. #4420')), null, 'Vergleichs-#N zählt nicht')
assert.equal(prNummer(agent('pruefer', 'Basis PR 5700 zuerst. Prüfe PR 5793')), null, 'zwei verschiedene PR N → null')
assert.equal(prNummer(agent('pruefer', 'Prüfe PR 5793, PR #5793 noch einmal')), 5793, 'dieselbe Nummer zweimal → gilt')
assert.equal(prNummer(agent('pruefer', 'Prüfe PR #5769'), ), 5769, 'PR #-Form')
assert.equal(prNummer(agent('pruefer', 'Prüfe PR 5769', 'Task')), 5769, 'Task wie Agent')
assert.equal(prNummer(agent('bauer', 'Baue PR 5769 nach')), null, 'anderer Agent-Typ')
assert.equal(prNummer(agent('pruefer', 'Prüfe ohne Nummer')), null, 'ohne Nummer')
assert.equal(prNummer(agent('pruefer', 'PR 12')), null, 'zu kurze Nummer')
assert.equal(prNummer(agent(undefined, 'PR 5769')), null, 'ohne Typ')
assert.equal(prNummer(agent('pruefer', 'PR 5769', 'Bash')), null, 'anderes Werkzeug')
assert.equal(prNummer({}), null)

const aufrufe = []
assert.equal(setzeEntwurf(agent('pruefer', 'PR 5769'), (pr) => aufrufe.push(pr)), 5769)
assert.deepEqual(aufrufe, [5769], 'gh pr ready --undo genau einmal')
assert.equal(setzeEntwurf(agent('bauer', 'PR 5769'), (pr) => aufrufe.push(pr)), null)
assert.deepEqual(aufrufe, [5769], 'kein Aufruf für Nicht-Prüfer')
assert.equal(setzeEntwurf(agent('pruefer', 'PR 5770'), () => { throw new Error('gh fehlt\nzweite Zeile') }), 5770, 'gh-Fehler blockiert nie')
console.log('pruefer-entwurf-test: ok')
