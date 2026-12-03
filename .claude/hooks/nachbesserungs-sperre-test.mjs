// Test für nachbesserungs-sperre.js: node .claude/hooks/nachbesserungs-sperre-test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { entscheide, prNummer, pruefe, ketteRot } = createRequire(import.meta.url)('./nachbesserungs-sperre.js')
const urteil = { body: '## Prüfer\nUrteil: **aendern**', created_at: '2026-11-23T17:48:54Z' }
const nachtrag = { body: 'Nachtrag: alle Punkte umgesetzt', created_at: '2026-11-23T17:50:13Z' }
const commit = { sha: 'abcdef1234567', committer: '2026-11-23T17:49:30Z' }

const fall = entscheide(4747, [urteil, nachtrag], [])
assert.equal(fall.erlaubt, false, 'Fall 4747: Nachtrag nach Urteil → deny')
assert.match(fall.grund, /PR 4747 wurde nach dem Prüfer-Urteil schon nachgebessert \(Nachtrag-Kommentar, 2026-11-23T17:50:13Z\)/)
assert.equal(entscheide(1, [urteil, { body: '**Nachtrag** x', created_at: '2026-11-23T18:00:00Z' }], []).erlaubt, false, 'fetter Nachtrag zählt')
assert.equal(entscheide(1, [urteil], [commit]).erlaubt, false, 'Commit nach Urteil → deny')
assert.match(entscheide(1, [urteil], [commit]).grund, /Commit abcdef123/)
assert.equal(entscheide(1, [urteil], []).erlaubt, true, 'ohne Nachtrag und Commit → allow')
assert.equal(entscheide(1, [urteil], [{ ...commit, committer: '2026-11-23T17:00:00Z' }]).erlaubt, true, 'Commit vor Urteil → allow')
assert.equal(entscheide(1, [{ ...nachtrag, created_at: '2026-11-23T17:00:00Z' }, urteil], []).erlaubt, true, 'Nachtrag vor Urteil → allow')
assert.equal(entscheide(1, [nachtrag], [commit]).erlaubt, true, 'ohne Prüfer-Urteil → allow')
assert.equal(entscheide(1, [{ body: 'Urteil: **freigabe**', created_at: urteil.created_at }, nachtrag], [commit]).erlaubt, true, 'Urteil freigabe → allow')
assert.equal(entscheide(1, [], []).erlaubt, true, 'leer → allow')

const ok = { body: 'Urteil: **ok**', created_at: '2026-11-23T18:10:00Z' }
const urteil2 = { body: 'Urteil: **aendern**', created_at: '2026-11-23T18:20:00Z' }
const nachtrag2 = { body: 'Nachtrag: Konflikt behoben', created_at: '2026-11-23T18:30:00Z' }
assert.equal(entscheide(1, [urteil, { body: '## Nachtrag (Kopf x)', created_at: nachtrag.created_at }], []).erlaubt, false, 'Markdown-Überschrift „## Nachtrag“ zählt')
assert.equal(entscheide(1, [urteil, { body: 'Kein Nachtrag nötig', created_at: nachtrag.created_at }], []).erlaubt, true, '„Kein Nachtrag“ mitten im Text zählt nicht')
assert.equal(entscheide(1, [urteil, nachtrag, ok], [commit]).erlaubt, true, 'aendern → Nachtrag → ok → allow')
assert.equal(entscheide(1, [urteil, nachtrag, { ...ok, body: 'Urteil: freigabe' }], []).erlaubt, true, 'freigabe nach aendern → allow')
assert.equal(entscheide(1, [urteil, nachtrag, ok, urteil2, nachtrag2], []).erlaubt, false, 'zweites aendern → Nachtrag → deny')
assert.equal(entscheide(1, [urteil, nachtrag, ok, urteil2], []).erlaubt, true, 'zweites aendern ohne Nachtrag → allow')
assert.equal(entscheide(1, [{ ...urteil, body: 'Urteil: ändern' }, nachtrag], []).erlaubt, false, 'Umlaut „ändern“ wie aendern')

// CI-Fix: roter Kopf nach Nachbesserung ist keine zweite Prüfrunde (PR 5767, 03.12.2026); Grund-Text der Sperre bleibt.
assert.equal(entscheide(5767, [urteil, nachtrag], [commit], true).erlaubt, true, 'Nachtrag, Kopf rot → allow')
assert.equal(entscheide(5767, [urteil], [commit], true).erlaubt, true, 'Commit, Kopf rot → allow')
assert.equal(entscheide(5767, [urteil, nachtrag], [commit], false).erlaubt, false, 'Nachtrag, Kopf grün → deny')
assert.equal(entscheide(5767, [urteil, nachtrag], [commit]).erlaubt, false, 'ohne Angabe wie grün → deny')
assert.match(entscheide(5767, [urteil, nachtrag], [], false).grund, /^PR 5767 wurde nach dem Prüfer-Urteil schon nachgebessert \(Nachtrag-Kommentar, 2026-11-23T17:50:13Z\) — erst den Nachtrag gegen die Liste abnehmen, keine zweite Nachbesserung \(Lehre 233\)\.$/)
assert.equal(entscheide(1, [urteil], [], true).erlaubt, true, 'ohne Nachbesserung bleibt allow')

assert.equal(prNummer('Nachbesserung PR 4747: Punkte'), 4747)
assert.equal(prNummer('Nachbesserung für #4724'), 4724)
assert.equal(prNummer('Neue Aufgabe PR 4747'), null, 'ohne „Nachbesserung“: null')
assert.equal(prNummer('Nachbesserung ohne Nummer'), null)

const rt = (action, body, tool_name = 'RemoteTrigger') => pruefe({ tool_name, tool_input: { action, body } })
assert.equal(rt('run', undefined), null, 'run ohne Body: frei')
assert.equal(rt('list', { prompt: 'Nachbesserung PR 4747' }), null, 'list: frei')
assert.equal(rt('update', { enabled: false }), null, 'update ohne Prompt: frei')
assert.equal(rt('update', { prompt: 'Nachbesserung PR 4747' }, 'Bash'), null, 'anderes Werkzeug: frei')
// Nur Kette-Checks öffnen die Sperre.
assert.equal(ketteRot([{ name: 'Kette – Logik 1', conclusion: 'failure' }]), true)
assert.equal(ketteRot([{ name: 'PR-Datenbau', conclusion: 'failure' }]), false, 'nicht „Kette“-Präfix')
assert.equal(ketteRot([{ name: 'Prüfer-Review', conclusion: 'failure' }]), false, 'Prüfer-Check zählt nicht')
assert.equal(ketteRot([{ name: 'Kette – Logik 1', conclusion: 'success' }, { name: 'Fremd', conclusion: 'failure' }]), false, 'fremder Check rot')
assert.equal(ketteRot([]), false)

// Verdrahtung in pruefe() mit Attrappe statt Netz.
const quelle = (laeufe) => ({ kommentare: () => [urteil, nachtrag], commits: () => [], laeufe: () => laeufe })
const eingabe = { tool_name: 'RemoteTrigger', tool_input: { action: 'run', body: { prompt: 'Nachbesserung PR 5767' } } }
assert.equal(pruefe(eingabe, quelle([{ name: 'Kette – Logik 1', conclusion: 'failure' }])), null, 'Kette rot → erlaubt')
assert.match(pruefe(eingabe, quelle([{ name: 'Kette – Logik 1', conclusion: 'success' }])), /schon nachgebessert/, 'Kette grün → gesperrt')
assert.match(pruefe(eingabe, quelle([{ name: 'Prüfer-Review', conclusion: 'failure' }])), /schon nachgebessert/, 'nur Prüfer rot → gesperrt')
assert.equal(pruefe(eingabe, { ...quelle([]), kommentare: () => { throw new Error('netz') } }), null, 'Netzfehler → durchlassen')
console.log('nachbesserungs-sperre-test: ok')
