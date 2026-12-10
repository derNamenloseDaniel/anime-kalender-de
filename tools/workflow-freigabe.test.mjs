import assert from 'node:assert/strict'
import { entscheiden, kommentarForm, lauf } from './workflow-freigabe.mjs'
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

// Ablauf (Prüfer 6472 Befund 2): Exit-Codes, --trocken schreibt nicht, Ablehnung schreibt nicht, Dateien über mehrere Seiten
function fakeGh({ dateienSeiten, kommentare, state = 'open' }) {
  const aufrufe = []
  const gh = (args) => {
    aufrufe.push(args)
    const pfad = args.find((a) => a.startsWith('repos/')) ?? ''
    if (args[0] === 'pr' && args[1] === 'comment') return ''
    if (pfad.includes('/files')) return JSON.stringify(dateienSeiten.map((s) => s.map((filename) => ({ filename }))))
    if (pfad.includes('/comments')) return JSON.stringify([kommentare.map((k) => ({ user: { login: k.login }, author_association: k.assoc, created_at: k.at, body: k.body }))])
    return JSON.stringify({ head: { sha: KOPF }, state })
  }
  return { gh, aufrufe, schrieb: () => aufrufe.some((a) => a[0] === 'pr' && a[1] === 'comment') }
}
const still = { log: () => {}, fehler: () => {} }
const VIELE = Array.from({ length: 100 }, (_, i) => `tools/f${i}.mjs`)
let f = fakeGh({ dateienSeiten: [VIELE, ['.github/workflows/a.yml']], kommentare: [urteil('33c569ba9', 'ok')] })
assert.equal(lauf(['6460'], { gh: f.gh, ...still }), 0, 'Freigabe: Exit 0')
assert.equal(f.schrieb(), true, 'ohne --trocken wird geschrieben (Workflow-Datei auf Seite 2 gefunden)')
assert.ok(f.aufrufe.find((a) => a[1] === 'comment').at(-1).startsWith(WORKFLOW_FREIGABE_PRAEFIX), 'geschrieben wird der Freigabe-Text')
assert.ok(f.aufrufe.find((a) => a.some((x) => x.includes('/files'))).includes('--paginate'), 'Dateiliste wird über alle Seiten gelesen')
f = fakeGh({ dateienSeiten: [WF], kommentare: [urteil('33c569ba9', 'ok')] })
assert.equal(lauf(['6460', '--trocken'], { gh: f.gh, ...still }), 0, 'trocken: Exit 0')
assert.equal(f.schrieb(), false, '--trocken schreibt nichts')
f = fakeGh({ dateienSeiten: [WF], kommentare: [urteil('33c569ba9', 'aendern')] })
assert.equal(lauf(['6460'], { gh: f.gh, ...still }), 1, 'Ablehnung: Exit 1')
assert.equal(f.schrieb(), false, 'Ablehnung schreibt nichts')
f = fakeGh({ dateienSeiten: [WF], kommentare: [urteil('33c569ba9', 'ok')], state: 'closed' })
assert.equal(lauf(['6460'], { gh: f.gh, ...still }), 1, 'geschlossener PR (REST state) wird abgelehnt')
assert.equal(lauf(['abc'], { gh: () => { throw new Error('darf nicht lesen') }, ...still }), 2, 'ungültige Nummer: Exit 2 ohne Abruf')

console.log('workflow-freigabe.test: ok (22 Fälle)')
