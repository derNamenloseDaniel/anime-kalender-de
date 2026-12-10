import assert from 'node:assert/strict'
import { entscheiden, kommentarForm } from './workflow-freigabe.mjs'
import { WORKFLOW_FREIGABE_PRAEFIX, workflowFreigabe } from './nacht-merger-wahl.mjs'

const KOPF = '33c569ba9aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const urteil = (kurz, titel, at = '2026-12-10T18:00:00Z') => ({ login: 'github-actions[bot]', assoc: 'NONE', at, body: `**Prüfer-Review** für ${kurz} - Urteil: **${titel}**\n\nText` })
const pr = (dateien, offen = true) => ({ kopf: KOPF, offen, dateien })
const WF = ['.github/workflows/zweige-aufraeumen.yml', 'tools/x.mjs']

// Freigabe nur bei Workflow-Dateien und Prüfer-ok am aktuellen Kopf
const ja = entscheiden(pr(WF), [urteil('33c569ba9', 'ok')], 6460)
assert.equal(ja.ok, true, 'Workflow-PR mit Prüfer-ok am Kopf wird freigegeben')
assert.ok(ja.text.startsWith(`${WORKFLOW_FREIGABE_PRAEFIX}33c569ba9`), 'erste Zeile ist genau die Form, die der Merger liest')
// Rundweg: der Merger erkennt den geschriebenen Text als Freigabe, wenn der Inhaber ihn schreibt
assert.equal(workflowFreigabe([{ login: 'derNamenloseDaniel', assoc: 'OWNER', body: ja.text }], KOPF).frei, true, 'Merger liest die Freigabe')

assert.equal(entscheiden(pr(['tools/x.mjs']), [urteil('33c569ba9', 'ok')], 1).ok, false, 'ohne Workflow-Datei keine Freigabe')
assert.equal(entscheiden(pr(['docs/.github/workflows/x.yml']), [urteil('33c569ba9', 'ok')], 1).ok, false, 'nur Pfade, die mit .github/workflows/ beginnen')
assert.equal(entscheiden(pr(WF, false), [urteil('33c569ba9', 'ok')], 1).ok, false, 'geschlossener PR bekommt keine Freigabe')
assert.equal(entscheiden(pr(WF), [], 1).ok, false, 'ohne Urteil keine Freigabe')
assert.equal(entscheiden(pr(WF), [urteil('ff2524382', 'ok')], 1).ok, false, 'ok an einem alten Kopf zählt nicht')
assert.equal(entscheiden(pr(WF), [urteil('33c569ba9', 'aendern')], 1).ok, false, 'Prüfer „aendern“ gibt nicht frei')
assert.equal(entscheiden(pr(WF), [urteil('33c569ba9', 'ok', '2026-12-10T17:00:00Z'), urteil('33c569ba9', 'aendern', '2026-12-10T18:00:00Z')], 1).ok, false, 'das jüngste Urteil zählt')
const fremd = { login: 'jemand', assoc: 'NONE', at: '2026-12-10T18:00:00Z', body: '**Prüfer-Review** für 33c569ba9 - Urteil: **ok**' }
assert.equal(entscheiden(pr(WF), [fremd], 1).ok, false, 'ein ok-Text eines anderen Nutzers zählt nicht')
const nachtrag = { login: 'derNamenloseDaniel', assoc: 'OWNER', at: '2026-12-10T18:00:00Z', body: '## Nachtrag (Abnahme Dirigent) — Kopf 33c569ba9' }
assert.equal(entscheiden(pr(WF), [nachtrag], 1).ok, false, 'ein eigener Nachtrag ersetzt das Prüfer-ok nicht')

assert.deepEqual(kommentarForm({ user: { login: 'a' }, author_association: 'OWNER', created_at: 't', body: 'b' }), { login: 'a', assoc: 'OWNER', at: 't', body: 'b' }, 'REST-Form')

console.log('workflow-freigabe.test: ok (12 Fälle)')
