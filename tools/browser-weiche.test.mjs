/* Wächter: jeder tools/*.test.mjs mit Playwright-Import hat die Browser-Weiche; dazu die Weiche selbst. */
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { entscheide, weicheFehlt, browserDa } from './browser-weiche.mjs'

const tools = dirname(fileURLToPath(import.meta.url))

// Weiche: Browser da -> laufen; fehlt -> Deploy überspringt, PR-Kette fällt durch (Kontrolle: andere Workflow-Namen).
assert.equal(entscheide(true, {}), 'laufen')
assert.equal(entscheide(true, { GITHUB_WORKFLOW: 'PR-Prüfkette' }), 'laufen')
assert.equal(entscheide(false, {}), 'ueberspringen')
assert.equal(entscheide(false, { GITHUB_WORKFLOW: 'Deploy' }), 'ueberspringen')
assert.equal(entscheide(false, { GITHUB_WORKFLOW: 'PR-Prüfkette' }), 'fehler')
const ohneBrowser = { executablePath: () => join(tools, 'gibt-es-nicht', 'chrome') }
assert.equal(browserDa('probe', ohneBrowser, {}), false)
assert.equal(process.exitCode, undefined, 'Überspringen setzt keinen Fehlercode')
const mitBrowser = { executablePath: () => process.execPath }
assert.equal(browserDa('probe', mitBrowser, {}), true, 'Browser da: Test läuft')
assert.equal(browserDa('probe', ohneBrowser, { GITHUB_WORKFLOW: 'PR-Prüfkette' }), false)
assert.equal(process.exitCode, 1, 'PR-Kette ohne Browser: Fehlercode')
process.exitCode = undefined

// Ohne eigene Umgebung gilt process.env (so rufen die Tests die Weiche auf): Pflicht-Workflow dort setzt den Fehlercode.
const vorherWorkflow = process.env.GITHUB_WORKFLOW
process.env.GITHUB_WORKFLOW = 'PR-Prüfkette'
const vorherFehler = console.error
const meldungen = []
console.error = (text) => meldungen.push(text)
try {
  assert.equal(browserDa('probe', ohneBrowser), false)
} finally {
  console.error = vorherFehler
  if (vorherWorkflow === undefined) delete process.env.GITHUB_WORKFLOW
  else process.env.GITHUB_WORKFLOW = vorherWorkflow
}
assert.equal(process.exitCode, 1, 'process.env als Vorgabe: PR-Kette ohne Browser fällt durch')
assert.deepEqual(meldungen, ['probe: FEHLER (kein Playwright-Browser in der PR-Prüfkette)'], 'Meldung nennt den Test')
process.exitCode = undefined

// Erkennung: ohne Weiche rot, mit Weiche grün, ohne Playwright egal.
assert.equal(weicheFehlt("import { chromium } from 'playwright'\n"), true)
assert.equal(weicheFehlt('const { chromium } = await import("playwright")'), true)
assert.equal(weicheFehlt('import { chromium } from "playwright-core"'), true)
assert.equal(weicheFehlt("import { chromium } from 'playwright'\nimport { browserDa } from './browser-weiche.mjs'"), false)
assert.equal(weicheFehlt("import assert from 'node:assert'"), false)
assert.equal(weicheFehlt('const { chromium } = await import( "playwright")'), true, 'dynamischer Import mit Leerzeichen')
assert.equal(weicheFehlt("xfrom 'playwright'"), false, '„from“ nur als ganzes Wort')
assert.equal(weicheFehlt('import { chromium } from "playwright"\nimport { browserDa } from "./browser-weiche.mjs"'), false, 'Weiche mit doppelten Anführungszeichen')
assert.equal(weicheFehlt("// Weiche: browser-weiche fehlt noch\nimport { chromium } from 'playwright'"), true, 'Erwähnung ohne Import zählt nicht')

const test = readdirSync(tools).filter((f) => f.endsWith('.test.mjs'))
const ohne = test.filter((f) => weicheFehlt(readFileSync(join(tools, f), 'utf8')))
assert.deepEqual(ohne, [], `Playwright ohne Browser-Weiche: ${ohne.join(', ')}`)
console.log(`browser-weiche: ok (${test.length} Tests geprüft, ohne Weiche: ${ohne.length})`)
