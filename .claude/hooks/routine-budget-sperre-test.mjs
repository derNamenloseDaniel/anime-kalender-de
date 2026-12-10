// Test für routine-budget-sperre.js: node .claude/hooks/routine-budget-sperre-test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { pruefe } = createRequire(import.meta.url)('./routine-budget-sperre.js')
const ev = (content) => ({ type: 'user', data: { message: { role: 'user', content } } })
const job = (...events) => ({ job_config: { ccr: { events } } })
const r = (action, body, tool_name = 'RemoteTrigger') => pruefe({ tool_name, tool_input: { action, body } })
const MIT = 'Auftrag: x\nAnfragebudget: höchstens 60 GitHub-REST-Abrufe.\nKeine Fragen im Chat.\nKein D1.'
const OHNE = 'Auftrag: x\nMach etwas.'

const grund = r('create', job(ev(OHNE)))
assert.match(grund, /Anfragebudget: höchstens/, 'create ohne Zeile: gesperrt')
assert.match(grund, /GitHub-REST-Abrufe/, 'Grund nennt die Vorlage')
assert.match(grund, /create/, 'Grund nennt die Aktion')
assert.equal(r('create', job(ev(MIT))), null, 'create mit Zeile: frei')
assert.equal(r('create', job(ev('anfragebudget:  HÖCHSTENS 5\nKEINE CHAT-FRAGEN'))), null, 'Groß/Klein und Leerraum egal')
assert.match(r('update', job(ev(OHNE))), /update/, 'update ohne Zeile: gesperrt')
assert.equal(r('update', job(ev(MIT))), null, 'update mit Zeile: frei')
assert.match(r('create', job(ev('Anfragebudget: viel'))), /Anfragebudget/, 'Zeile ohne Zahl: gesperrt')
assert.match(r('create', job(ev('Anfragebudget: höchstens viele'))), /Anfragebudget/, 'höchstens ohne Zahl: gesperrt')
assert.match(r('create', job(ev(MIT), ev(OHNE))), /1 Auftragstext/, 'zwei Events, eins ohne Zeile: gesperrt')
assert.equal(r('create', job(ev(MIT), ev(MIT))), null, 'zwei Events mit Zeile: frei')
assert.equal(r('create', job(ev([{ type: 'text', text: MIT }]))), null, 'content als Textblöcke mit Zeile: frei')
assert.match(r('create', job(ev([{ type: 'text', text: OHNE }]))), /Anfragebudget/, 'content als Textblöcke ohne Zeile: gesperrt')
assert.match(r('create', job(ev(''))), /Anfragebudget/, 'leerer Text: gesperrt')
assert.equal(r('update', { enabled: false }), null, 'update nur enabled: frei')
assert.equal(r('update', undefined), null, 'update ohne body: frei')
assert.equal(r('update', { job_config: {} }), null, 'update ohne ccr: frei')
assert.equal(r('create', { job_config: { ccr: {} } }), null, 'ohne events: frei')
for (const a of ['run', 'list', 'get', 'list_runs', 'get_run_log']) assert.equal(r(a, job(ev(OHNE))), null, `${a}: frei`)
assert.equal(r('create', job(ev(OHNE)), 'Bash'), null, 'anderes Werkzeug: unberührt')
assert.match(r('create', job(ev(OHNE)), 'mcp__x__RemoteTrigger'), /Anfragebudget/, 'Präfix-Name wird erkannt')
assert.equal(pruefe({}), null, 'leere Eingabe: frei')
const NUR_BUDGET = 'Auftrag: x\nAnfragebudget: höchstens 60 GitHub-REST-Abrufe.'
const gf = r('create', job(ev(NUR_BUDGET)))
assert.match(gf, /Keine Fragen im Chat/, 'Budget ohne Fragen-Satz: gesperrt')
assert.match(gf, /Lehre 290/, 'Grund nennt die Lehre')
assert.match(r('update', job(ev(MIT), ev(NUR_BUDGET))), /1 Auftragstext/, 'zwei Events, eins ohne Fragen-Satz: gesperrt')
assert.match(r('create', job(ev('Keine Fragen im Chat.'))), /Anfragebudget/, 'Fragen-Satz ohne Budget: Budget-Grund zuerst')
assert.equal(r('create', job(ev(NUR_BUDGET + '\nKEINE CHAT-FRAGEN (Daniel): …'))), null, 'Schreibweise des Orchester-Auftrags: frei')
assert.match(r('create', job(ev(NUR_BUDGET + '\nFragen im Chat sind erlaubt.'))), /Keine Fragen/, 'Satz ohne „keine“: gesperrt')
console.log('routine-budget-sperre-test: ok')
