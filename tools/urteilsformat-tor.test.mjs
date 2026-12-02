/**
 * Test für `.claude/hooks/urteilsformat-tor.js` (über den Dispatcher `dispatch-pretooluse.js`): ein Prüferauftrag, der für den
 * PR-Kommentar ein eigenes Urteilsformat vorgibt, wird abgelehnt; die echten Aufträge zu PR 5708/5709 (abgelehnt) und 5712
 * (durch) liegen als Textdateien unter tools/testdaten/urteilsformat/. Tor und Leser (tools/liegegut.mjs) teilen tools/pruefer-urteil.cjs.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { urteile } from './liegegut.mjs'

const require = createRequire(import.meta.url)
const hooks = join(import.meta.dirname, '..', '.claude', 'hooks')
const { entscheide } = require(join(hooks, 'dispatch-pretooluse.js'))
const testdaten = join(import.meta.dirname, 'testdaten', 'urteilsformat')
const auftrag5708 = readFileSync(join(testdaten, 'pruefer-auftrag-5708-5709.txt'), 'utf8')
const auftrag5712 = readFileSync(join(testdaten, 'pruefer-auftrag-5712.txt'), 'utf8')
const FORMAT = 'Prüfer Runde N: freigeben|ändern (Kopf <sha>)'

const agent = (prompt, subagent_type = 'pruefer', tool_name = 'Agent') => entscheide({ tool_name, tool_input: { subagent_type, prompt, description: 'x' } })
const abgelehnt = (prompt, was) => assert.equal(agent(prompt)?.permissionDecision, 'deny', `abgelehnt: ${was}`)
const durch = (prompt, was) => assert.equal(agent(prompt), null, `durch: ${was}`)

// Echter Fehlauftrag 5708/5709: „## Prüfer-Urteil für <kopf 10 Zeichen>: ok“; die Ablehnung nennt das Format des Lesers.
const fehl = agent(auftrag5708)
assert.equal(fehl?.permissionDecision, 'deny', 'Auftrag 5708/5709: deny')
assert.ok(fehl.permissionDecisionReason.includes('## Prüfer-Urteil für <kopf 10 Zeichen>: ok'), 'Ablehnung zitiert die fremde Vorgabe')
assert.ok(fehl.permissionDecisionReason.includes(FORMAT), 'Ablehnung nennt das richtige Format')
assert.equal(agent(auftrag5708, 'pruefer', 'Task')?.permissionDecision, 'deny', 'Werkzeugname Task: deny')

// Gültiger Auftrag (5712) und Aufträge ohne Formatvorgabe gehen durch.
durch(auftrag5712, 'Auftrag 5712 nennt das Format aus pruefer.md')
durch('Prüfe PR 1234 nach .claude/agents/pruefer.md. Urteil als PR-Kommentar per `gh pr comment 1234 --body-file <datei>`.', 'ohne Formatvorgabe')
durch('Prüfe PR 1234 (Stufe 1). Bericht an mich höchstens zehn Zeilen.', 'ohne Kommentar und ohne Urteil')
durch('Urteil als PR-Kommentar, erste Zeile „Prüfer Runde 2: ändern (Kopf 0123abc)“ mit Liste.', 'Format des Lesers im Zitat „…“')
durch('Kommentar per gh pr comment, erste Zeile “Prüfer Runde 2: freigeben (Kopf abc1234)”.', 'Format des Lesers im Zitat “…”')
durch('Kommentar per gh pr comment, erste Zeile "Prüfer Runde 1: ändern (Kopf abc1234)".', 'Format des Lesers im Zitat "…"')
durch('Kommentar per gh pr comment, erste Zeile `Prüfer Runde 1: freigeben (Kopf abc1234)`.', 'Format des Lesers in Backticks')
durch('Kommentar per gh pr comment. Wenn die Kette „ok“ meldet, fertig.', 'bloßes „ok“ ohne Urteil und ohne Kopf-Merkmal')
durch('Urteil als PR-Kommentar nach pruefer.md.\nTests ok? Dann weiter.', 'ok in einer anderen Zeile als Urteil')

// Fremde Formate für den Kommentar: Zitat, Zeile ohne Zitat, Überschrift, Review-Knopf, ok statt freigeben.
abgelehnt('Urteil als PR-Kommentar `ok` oder `aendern` mit nummerierter, vollständiger Liste.', 'Urteil ok/aendern in Backticks')
abgelehnt('Poste es als PR-Kommentar. Erste Zeile „Prüfer Runde 1: ok“.', 'Prüfer Runde 1: ok (nur das Zitat entscheidet)')
abgelehnt('Kommentar am PR mit Überschrift „## Prüfer (lokal): frei“.', 'Überschrift mit frei')
abgelehnt('Urteil als PR-Kommentar: ok oder ändern.', 'Zeile ohne Zitat, nur ok')
abgelehnt('Urteil als Review am PR: `gh pr review 1234 --approve` mit Liste.', 'gh pr review --approve')
abgelehnt('Poste das Urteil per gh pr comment.\nErste Zeile „## Prüfer-Urteil: ok“.', 'Kommentar und Format in verschiedenen Zeilen eines Absatzes')
const zeilenFund = agent('Urteil frei oder ändern, als PR-Kommentar per gh pr comment.')
assert.equal(zeilenFund?.permissionDecision, 'deny', 'abgelehnt: Zeile ohne Zitat, Wort frei')
assert.ok(zeilenFund.permissionDecisionReason.includes('(„Urteil frei oder ändern, als PR-Kommentar per gh pr comment.“)'), 'Ablehnung zitiert die ganze Zeile')
const { fremdeFormate } = require(join(hooks, 'urteilsformat-tor.js'))
const { URTEIL_ZEILE } = require(join(import.meta.dirname, 'pruefer-urteil.cjs'))
const langeZeile = `Urteil ok als PR-Kommentar, ${'lang '.repeat(40)}`
assert.deepEqual(fremdeFormate(langeZeile, URTEIL_ZEILE), [langeZeile.slice(0, 120)], 'Zeilenfund auf 120 Zeichen gekürzt (Export für die Korpusmessung)')

// Urteil nur im Bericht oder ausdrücklich nicht als Kommentar: liegegut liest es nicht, das Tor lässt es durch.
durch('Urteil als PR-Kommentar nach pruefer.md. Bericht an mich höchstens 10 Zeilen: Urteil frei/ändern.', 'Urteil frei im Bericht-Satz')
abgelehnt('Urteil als PR-Kommentar nach pruefer.md. Höchstens 10 Zeilen: Urteil frei/ändern.', 'knapp daneben: derselbe Satz ohne Bericht')
abgelehnt('Bericht an mich höchstens 10 Zeilen. Kommentar am PR: „## Prüfer-Urteil: ok“.', 'Bericht-Satz endet am Punkt, der nächste Satz zählt')
durch('Urteil „ok“ oder „ändern“ nur im Bericht, nicht als PR-Kommentar.', 'verneinter Kommentar')
durch('Kommentar per gh pr comment wie in pruefer.md.\n\nAm Ende: Urteil „ok“ oder „ändern“ in deiner Antwort.', 'Formatvorgabe in einem Absatz ohne Kommentar')

// Nur Prüferaufträge: derselbe Text an einen Bauer geht durch; andere Module lesen den Agent-Prompt nicht als Befehl.
assert.equal(agent(auftrag5708, 'bauer'), null, 'Bauer mit demselben Text: durch')
assert.equal(agent('Committe mit git commit --no-verify -m x, dann gh pr create, dann powershell.exe -c dir.', 'bauer'), null, 'Bauer-Prompt mit Sperrwörtern: kein deny anderer Module')

// Tor und Leser aus einer Quelle: was das Tor als Format durchlässt, liest liegegut als Urteil; das abgelehnte liest es nicht.
const daniel = (body) => ({ author: { login: 'derNamenloseDaniel' }, createdAt: '2026-12-02T12:00:00Z', body })
const gelesen = urteile([daniel('Prüfer Runde 1: freigeben (Kopf c340bac693)\n\n1. …')])
assert.deepEqual(gelesen.map(({ kopf, gut }) => ({ kopf, gut })), [{ kopf: 'c340bac693', gut: true }], 'liegegut liest das kanonische Urteil')
assert.equal(urteile([daniel('## Prüfer-Urteil für c340bac693: ok')]).length, 0, 'liegegut liest das 5708-Format nicht')
assert.equal(urteile([daniel('Prüfer Runde 1: ok (Kopf c340bac693)')]).length, 0, 'liegegut liest „ok“ nicht')
assert.equal(urteile([daniel('## Prüfer-Urteil: freigeben (Kopf c340bac693)')]).length, 0, 'liegegut liest nur Zeilen ab „Prüfer“')
abgelehnt('Kommentar am PR, erste Zeile „## Prüfer-Urteil: freigeben (Kopf c340bac693)“.', 'Überschrift vor Prüfer liest liegegut nicht')
durch('Urteil als PR-Kommentar, erste Zeile „Prüfer Runde 1: freigeben (Kopf c340bac693)“.', 'das gelesene Urteil als Vorgabe')

// Matcher: der Eintrag in settings.json, der den Dispatcher ruft, nennt Agent und Task (sonst läuft das Tor nie).
export function dispatcherMatcherNennt(settings, werkzeug) {
  const eintraege = (settings.hooks?.PreToolUse ?? []).filter((e) => (e.hooks ?? []).some((h) => String(h.command).includes('dispatch-pretooluse')))
  return eintraege.length > 0 && eintraege.every((e) => String(e.matcher).split('|').includes(werkzeug))
}
const settings = JSON.parse(readFileSync(join(hooks, '..', 'settings.json'), 'utf8'))
assert.ok(dispatcherMatcherNennt(settings, 'Agent'), 'settings.json: Dispatcher-Matcher nennt Agent')
assert.ok(dispatcherMatcherNennt(settings, 'Task'), 'settings.json: Dispatcher-Matcher nennt Task')
const eintrag = (matcher) => ({ hooks: { PreToolUse: [{ matcher, hooks: [{ command: 'node dispatch-pretooluse.js' }] }] } })
assert.equal(dispatcherMatcherNennt(eintrag('Edit|Bash'), 'Agent'), false, 'Matcher ohne Agent: rot')
assert.equal(dispatcherMatcherNennt(eintrag('Bash|Agentx'), 'Agent'), false, 'Teilname zählt nicht')
assert.equal(dispatcherMatcherNennt({ hooks: { PreToolUse: [{ matcher: 'Agent', hooks: [{ command: 'node pruefrunden.js' }] }] } }, 'Agent'), false, 'Agent nur am fremden Eintrag: rot')

// Als Prozess: deny als Hook-Ausgabe; fehlt die gemeinsame Quelle, läuft der Start durch (Zeile auf stderr).
const wurzel = mkdtempSync(join(tmpdir(), 'urteilsformat-tor-'))
try {
  const kopie = join(wurzel, '.claude', 'hooks')
  mkdirSync(kopie, { recursive: true })
  for (const d of readdirSync(hooks)) copyFileSync(join(hooks, d), join(kopie, d))
  const eingabe = (prompt) => JSON.stringify({
    tool_name: 'Agent',
    tool_input: { subagent_type: 'pruefer', prompt },
  })
  const lauf = (prompt) => spawnSync(process.execPath, [join(kopie, 'dispatch-pretooluse.js')], {
    input: eingabe(prompt),
    encoding: 'utf8',
    timeout: 30000,
    windowsHide: true,
  })
  const ohneQuelle = lauf(auftrag5708)
  assert.equal(ohneQuelle.status, 0)
  assert.equal(ohneQuelle.stdout, '', 'ohne tools/pruefer-urteil.cjs: keine Entscheidung')
  assert.match(ohneQuelle.stderr, /urteilsformat-tor\.js: /, 'ohne Quelle: Zeile auf stderr')
  mkdirSync(join(wurzel, 'tools'))
  copyFileSync(join(import.meta.dirname, 'pruefer-urteil.cjs'), join(wurzel, 'tools', 'pruefer-urteil.cjs'))
  const prozess = lauf(auftrag5708)
  assert.equal(prozess.status, 0)
  const aus = JSON.parse(prozess.stdout).hookSpecificOutput
  assert.equal(aus.permissionDecision, 'deny', 'Prozess: deny')
  assert.match(aus.permissionDecisionReason, /^Urteilsformat-Tor: /m)
  assert.equal(lauf(auftrag5712).stdout, '', 'Prozess: Auftrag 5712 ohne Entscheidung')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('urteilsformat-tor ok: 5708/5709 abgelehnt, 5712 durch, Bericht-Urteil durch, Matcher Agent|Task, Prozess deny')
