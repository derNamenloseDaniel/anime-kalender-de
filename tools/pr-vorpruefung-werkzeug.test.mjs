/** Tests für tools/pr-vorpruefung-werkzeug.mjs und hinweiseVon aus tools/pr-vorpruefung.mjs: `node tools/pr-vorpruefung-werkzeug.test.mjs`. */
import assert from 'node:assert/strict'
import { hinweiseVon } from './pr-vorpruefung.mjs'
import { neueWerkzeuge, werkzeugOhneTestRot } from './pr-vorpruefung-werkzeug.mjs'

const dateien = (o) => new Map(Object.entries(o))
const rot = (nameStatus, d, freigabeText = null) => werkzeugOhneTestRot({ nameStatus, dateien: dateien(d), freigabeText })

// neueWerkzeuge: nur Status A, nur Werkzeuge (keine Tests, keine Typdeklarationen, kein archiv)
const NS = ['A\ttools/a.mjs', 'M\ttools/b.mjs', 'A\ttools/c.test.mjs', 'A\ttools/d.d.ts', 'A\ttools/archiv/e.mjs', 'A\tweb/src/f.ts', 'A\ttools/lib/g.ts', 'D\ttools/h.mjs'].join('\n')
assert.deepEqual(neueWerkzeuge(NS), ['tools/a.mjs', 'tools/lib/g.ts'])

// zwei neue Werkzeuge, eins mit Test, eins ohne
const mitUndOhne = { 'tools/neu-a.mjs': 'x', 'tools/neu-b.mjs': 'x', 'tools/neu-b.test.mjs': "import './neu-b.mjs'" }
const ns2 = 'A\ttools/neu-a.mjs\nA\ttools/neu-b.mjs\nA\ttools/neu-b.test.mjs'
const r = rot(ns2, mitUndOhne)
assert.equal(r.length, 1)
assert.match(r[0], /^tools\/neu-a\.mjs hat keinen Test/)

// Freigabe mit Grund löst das Werkzeug aus; ein Eintrag für ein anderes Werkzeug nicht
assert.deepEqual(rot(ns2, mitUndOhne, 'tools/neu-a.mjs # braucht Chromium im Testjob'), [])
assert.equal(rot(ns2, mitUndOhne, 'tools/anderes.mjs # braucht Chromium im Testjob').length, 1)
// Altbestand: geändert (M) zählt nicht, auch ohne Test
assert.deepEqual(rot('M\ttools/alt.mjs', { 'tools/alt.mjs': 'x', 'tools/alt2.mjs': 'x' }), [])
// kein Diff-Werkzeug: leer, auch wenn andere Werkzeuge ohne Test existieren
assert.deepEqual(rot('A\tdocs/a.md', { 'tools/alt.mjs': 'x' }), [])
// Test nennt das Werkzeug nur im Kommentar: zählt nicht (Regel des Wächters)
assert.equal(rot('A\ttools/k.mjs', { 'tools/k.mjs': 'x', 'tools/k.test.mjs': '// k.mjs\nexport const a = 1\n' }).length, 1)

// hinweiseVon: Reihenfolge und Quellen (zwei Glieder je Rolle: Text-Hinweis, Mutant, neuer Test, Stempel)
const lies = (n) => (n === 'tools/mutationen/x.json' ? JSON.stringify([{ name: 'm1', aenderungen: [{ datei: 'a.ts', suche: 'a', ersetze: 'b' }] }, { name: 'm2', aenderungen: [{ datei: 'a.ts', suche: 'a', ersetze: 'c' }], tests: ['t'] }]) : n === 'data/patchnotes/_ueberarbeitet-bis.txt' ? '2000-01-01\n' : n === 'tools/q.test.mjs' ? 'export const q = 1\n' : null)
const h = hinweiseVon({
  gelb: ['gelb1', 'gelb2'],
  dateien: ['tools/mutationen/x.json', 'tools/q.test.mjs', 'data/patchnotes/a.yaml'],
  nameStatus: 'A\ttools/mutationen/x.json\nA\ttools/q.test.mjs\nM\tdata/patchnotes/a.yaml',
  text: 'Text',
  lies,
  liesBasis: () => null,
  heute: '2026-12-04',
})
assert.equal(h.length, 5, h.join('\n'))
assert.deepEqual(h.slice(0, 2), ['gelb1', 'gelb2'])
assert.match(h[2], /neuer Mutant „m1“ ohne Feld tests/)
assert.match(h[3], /Neuer Test tools\/q\.test\.mjs/)
assert.match(h[4], /2000-01-01/)
assert.equal(hinweiseVon({ gelb: [], dateien: [], nameStatus: '', text: 't', lies: () => null, liesBasis: () => null, heute: '2026-12-04' }).length, 0)
console.log('pr-vorpruefung-werkzeug.test: grün')
