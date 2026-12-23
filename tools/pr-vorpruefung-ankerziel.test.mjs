/** Test zu tools/pr-vorpruefung-ankerziel.mjs: Anker, die nach dem PR auf eine andere Quellzeile zeigen. */
import assert from 'node:assert/strict'
import { ankerAbsicht, ankerZielRot } from './pr-vorpruefung-ankerziel.mjs'

const LISTE = 'tools/mutationen/l.json'
const mutant = (name, zeile, mehr = {}) => ({ name, datei: 'q.ts', suche: '2', ersetze: '0', zeile, ...mehr })
// Basis: Zeile 3 und 6 enthalten beide die gesuchte „2“; der PR fügt hinter Zeile 1 zwei Zeilen ein (3 → 5, 6 → 8)
const BASIS = 'a\nb\nx: 2\nc\nd\ny: 2\n'
const DIFF = 'diff --git a/q.ts b/q.ts\n--- a/q.ts\n+++ b/q.ts\n@@ -1,0 +2,2 @@\n+n1\n+n2 = 2\n'
const lauf = (alt, neu, { diff = DIFF, text = '', status = 'M' } = {}) =>
  ankerZielRot({ nameStatus: `${status}\t${LISTE}\nM\tq.ts`, diff, text, lies: () => JSON.stringify(neu), liesBasis: (p) => (p === LISTE ? JSON.stringify(alt) : BASIS) })

const rot = lauf([mutant('q.ts:6 Zahl', 6)], [mutant('q.ts:5 Zahl', 5)])
assert.equal(rot.length, 1, 'Anker auf der Nachbarstelle ist rot')
assert.match(rot[0], /„q\.ts:5 Zahl“: q\.ts zeile 5, richtig 8 \(vorher 6\)/)
assert.match(lauf([mutant('m', 6)], [mutant('m', 6)])[0], /zeile 6, richtig 8/, 'nicht nachgezogener Anker ist rot')
assert.deepEqual(lauf([mutant('q.ts:6 Zahl', 6)], [mutant('q.ts:8 Zahl', 8)]), [], 'richtig nachgezogen')
assert.deepEqual(lauf([mutant('m', 6)], [mutant('m', 5)], { text: 'Anker: absichtlich – prüft jetzt x' }), [], 'Absicht mit Grund')
assert.equal(lauf([mutant('m', 6)], [mutant('m', 5)], { text: 'Anker: absichtlich' }).length, 1, 'Absicht ohne Grund zählt nicht')
assert.equal(ankerAbsicht('x\nAnker: absichtlich - Grund'), true)
assert.deepEqual(lauf([mutant('m', 5)], [mutant('m', 8)]), [], 'lag schon in der Basis daneben: Reparatur')
assert.deepEqual(lauf([mutant('m1', 3), mutant('m2', 3)], [mutant('m1', 5), mutant('m2', 8)]), [], 'Dublette auf einer Zeile: Reparatur')
assert.deepEqual(lauf([mutant('m', 6)], [mutant('neu', 5)]), [], 'neuer Mutant hat kein Vorher')
assert.deepEqual(lauf([mutant('m', 6)], [mutant('m', 5)], { status: 'A' }), [], 'neue Liste hat kein Vorher')
assert.deepEqual(lauf([mutant('m', 6)], [mutant('m', 3)], { diff: '' }), [], 'Quelldatei nicht im Diff')
const geaendert = DIFF.replace('@@ -1,0 +2,2 @@', '@@ -6 +6,2 @@')
assert.deepEqual(lauf([mutant('m', 6)], [mutant('m', 3)], { diff: geaendert }), [], 'der PR ändert die Zeile selbst: kein Urteil')
assert.deepEqual(ankerZielRot({ nameStatus: `M\t${LISTE}`, diff: DIFF, text: '', lies: () => '{kaputt', liesBasis: () => '[]' }), [], 'kaputte Liste meldet ankerRot, nicht diese Prüfung')
assert.deepEqual(ankerZielRot({ nameStatus: 'M\tq.ts', diff: DIFF, text: '', lies: () => null, liesBasis: () => null }), [], 'ohne Liste im Diff')
const viele = Array.from({ length: 13 }, (_, i) => [mutant(`m${i}`, 6, { ersetze: `${i}` }), mutant(`m${i}`, 5, { ersetze: `${i}` })])
const lang = lauf(viele.map((v) => v[0]), viele.map((v) => v[1]))[0]
assert.match(lang, /etwas anderes \(13\)/)
assert.match(lang, /„m11“[^]*… und 1 weitere/)
assert.doesNotMatch(lang, /„m12“/, 'nach zwölf Zeilen gekürzt')

console.log('pr-vorpruefung-ankerziel.test: ok')
