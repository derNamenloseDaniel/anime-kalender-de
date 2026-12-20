// Test zu .claude/hooks/ziele-prs.js (13.12.2026): gh-Antwort verdichten, Drossel, Fehler behält den letzten Stand, atomares Schreiben.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const h = require(join(import.meta.dirname, '..', '.claude', 'hooks', 'ziele-prs.js'))

const ANTWORT = JSON.stringify([
  { number: 6767, title: 'Wächter: Folge von heute', state: 'OPEN', mergedAt: null, createdAt: '2026-12-13T14:00:00Z', updatedAt: '2026-12-13T15:20:00Z', labels: [{ name: 'ziel-fehlerfrei' }, { name: 'stufe-1' }] },
  { number: 6750, title: 'data: Belege', state: 'MERGED', mergedAt: '2026-12-12T09:00:00Z', updatedAt: '2026-12-12T09:00:00Z', labels: [{ name: 'ziel-daten' }] },
])

// Je Ziel eine Abfrage (nie „keins“), JSON-Felder fest; mehrfach gelieferte PRs einmal
assert.deepEqual(h.LABELS, ['ziel-token', 'ziel-daten', 'ziel-autonomie', 'ziel-fehlerfrei', 'ziel-schnell-live'])
assert.deepEqual(h.argsFuer('ziel-daten').slice(4, 10), ['--state', 'all', '--label', 'ziel-daten', '--limit', '20'])
assert.ok(h.argsFuer('ziel-daten').at(-1).includes('createdAt'))
assert.deepEqual(h.verdichte(ANTWORT, ANTWORT).length, 2)
assert.deepEqual(h.verdichte(ANTWORT)[0], { nr: 6767, titel: 'Wächter: Folge von heute', zustand: 'OPEN', gemergt: null, erstellt: '2026-12-13T14:00:00Z', geaendert: '2026-12-13T15:20:00Z', ziele: ['ziel-fehlerfrei'] })
assert.throws(() => h.verdichte('{}'), /keine Liste/)

const ordner = mkdtempSync(join(tmpdir(), 'ziele-prs-'))
try {
  const env = { ZIELE_PRS_DATEI: join(ordner, 'z.json') }
  const lies = () => JSON.parse(readFileSync(env.ZIELE_PRS_DATEI, 'utf8'))
  let aufrufe = 0
  const gh = () => (aufrufe++, ANTWORT)
  const T = Date.parse('2026-12-13T16:00:00Z')

  assert.equal(h.lauf({ hook_event_name: 'UserPromptSubmit' }, { env, gh, jetzt: T }), '2 PRs')
  assert.deepEqual([lies().t, lies().stand, lies().prs.length], [T, T, 2])
  // Drossel 5 min: Eingabe 1 min später läuft nicht, ein ändernder gh-pr-Befehl sofort
  assert.equal(h.lauf({ hook_event_name: 'UserPromptSubmit' }, { env, gh, jetzt: T + 60_000 }), 'übersprungen')
  assert.equal(h.lauf({ hook_event_name: 'PostToolUse', tool_input: { command: 'gh pr merge 6767 --squash' } }, { env, gh, jetzt: T + 61_000 }), '2 PRs')
  assert.equal(aufrufe, 10) // zwei Läufe × fünf Ziele
  // pr-einreichen.sh und pr-mergen.mjs rufen gh pr create/merge selbst: ebenfalls sofort
  assert.equal(h.lauf({ hook_event_name: 'PostToolUse', tool_input: { command: 'PR_ZIEL=daten bash tools/pr-einreichen.sh "t" "b"' } }, { env, gh, jetzt: T + 62_000 }), '2 PRs')
  assert.equal(h.lauf({ hook_event_name: 'PostToolUse', tool_input: { command: 'node tools/pr-mergen.mjs 6767' } }, { env, gh, jetzt: T + 63_000 }), '2 PRs')
  assert.equal(h.lauf({ hook_event_name: 'PostToolUse', tool_input: { command: 'git status' } }, { env, gh, jetzt: T + 64_000 }), 'übersprungen')
  // Fehler: alter Stand bleibt samt Zeitpunkt des letzten Erfolgs
  const kaputt = () => {
    throw new Error('HTTP 502\nmehr')
  }
  assert.equal(h.lauf({ jetzt: true }, { env, gh: kaputt, jetzt: T + 600_000 }), 'Fehler: HTTP 502')
  assert.deepEqual([lies().fehler, lies().prs.length, lies().stand], ['HTTP 502', 2, T + 63_000])
  // kaputte Zustandsdatei: läuft trotzdem
  writeFileSync(env.ZIELE_PRS_DATEI, 'kein json')
  assert.equal(h.lauf({ hook_event_name: 'UserPromptSubmit' }, { env, gh, jetzt: T }), '2 PRs')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('ziele-prs-hook.test: verdichten, Drossel, Fehler behält Stand, kaputte Datei grün')
