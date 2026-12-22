/** Test zu tools/pr-vorpruefung-rotbeleg.mjs und tools/lib/diff-lesen.mjs: Beleg neuer Tests, Verdrahtungs-Hinweis, Zeilenabbildung. */
import assert from 'node:assert/strict'
import { leseDiff, neueZeile } from './lib/diff-lesen.mjs'
import { rotBeleg, testsMitPruefling, verdrahtungHinweise } from './pr-vorpruefung-rotbeleg.mjs'

const block = (pfad, ...zeilen) => `diff --git a/${pfad} b/${pfad}\n--- a/${pfad}\n+++ b/${pfad}\n@@ -1,0 +2,${zeilen.length} @@\n${zeilen.map((z) => `+${z}`).join('\n')}\n`

// Diff lesen: eine hinzugefügte Zeile, die wie ein Dateikopf aussieht, eröffnet keine Datei; Löschungen stehen unter dem alten Pfad
const gelesen = leseDiff(`${block('a.mjs', '++ b/falsch.mjs', 'x')}diff --git a/weg.mjs b/weg.mjs\n--- a/weg.mjs\n+++ /dev/null\n@@ -1,3 +0,0 @@\n-alt\n`)
assert.deepEqual([...gelesen.keys()], ['a.mjs', 'weg.mjs'])
assert.deepEqual(gelesen.get('a.mjs').plus, ['++ b/falsch.mjs', 'x'])
assert.deepEqual(gelesen.get('weg.mjs').hunks, [{ alt: 1, altN: 3, neu: 0, neuN: 0 }])
assert.deepEqual(leseDiff('diff --git a/n b/n\n--- /dev/null\n+++ b/n\n@@ -0,0 +1 @@\n+z\n').get('n').hunks, [{ alt: 0, altN: 0, neu: 1, neuN: 1 }])
assert.deepEqual(leseDiff(`${block('a', 'z').replace('-1,0 +2,1', '-4 +5')}`).get('a').hunks, [{ alt: 4, altN: 1, neu: 5, neuN: 1 }], 'ohne Länge gilt eine Zeile')

// Zeilenabbildung: Einfügung hinter Zeile 5 (2 Zeilen), Ersetzung 10–11 durch eine Zeile
const HUNKS = [{ alt: 5, altN: 0, neu: 6, neuN: 2 }, { alt: 10, altN: 2, neu: 12, neuN: 1 }]
assert.deepEqual([4, 5, 6, 9, 10, 11, 12].map((z) => neueZeile(HUNKS, z)), [4, 5, 8, 11, null, null, 13])

const TEST = 'tools/x.test.mjs'
const QUELLE = "import { f } from './x.mjs'\n"
const lies = (p) => (p === TEST ? QUELLE : null)
const NEU = { nameStatus: `A\t${TEST}\nM\ttools/x.mjs`, diff: block(TEST, 'assert.ok(f)') + block('tools/x.mjs', 'const a = 1'), lies }
const ERWEITERT = { ...NEU, nameStatus: `M\t${TEST}\nM\ttools/x.mjs`, diff: block(TEST, 'assert.ok(f)', 'assert.equal(f(1), 2)') }

const ohne = rotBeleg({ ...NEU, text: 'Neuer Test. Alles grün.' })
assert.equal(ohne.rot.length, 1, 'neuer Test mit geändertem Prüfling und ohne Beleg ist rot')
assert.match(ohne.rot[0], /tools\/x\.test\.mjs/)
assert.equal(rotBeleg({ ...ERWEITERT, text: 'Alles grün.' }).rot.length, 1, 'erweiterter Test ohne Beleg ist rot')
assert.equal(rotBeleg({ ...ERWEITERT, diff: block(TEST, 'assert.ok(f)'), text: 'Alles grün.' }).rot.length, 0, 'eine einzelne nachgezogene Zusicherung zählt nicht')
assert.equal(rotBeleg({ ...NEU, nameStatus: `D\t${TEST}\nM\ttools/x.mjs`, text: 'Alles grün.' }).rot.length, 0, 'gelöschter Test zählt nicht')
assert.equal(rotBeleg({ ...NEU, nameStatus: `A\t${TEST}\nM\ttools/anders.mjs`, text: 'Alles grün.' }).rot.length, 0, 'unveränderter Prüfling: kein Befund')

// Wortlaute aus echten PR-Texten dieser Woche (7186, 7203, 7544, 7386)
for (const text of ['Basis rot (K50): 22 rote Zeilen', 'gegen origin/zug rot (1 !== 0)', 'Neuer Test gegen die zug-Fassung rot (`actual: 0`)', 'Basisstand (Commit 1) 110 statt 2, rot.', 'ohne den Aufruf sind 2 Fälle rot', 'Rot gegen die alte Fassung: 3 Fälle'])
  assert.deepEqual(rotBeleg({ ...NEU, text }), { rot: [], gelb: [] }, `gilt als Basisbeleg: ${text}`)
for (const text of ['Mutationsprobe: 7 Mutanten, alle rot', '25 rot, 0 überlebt (Mutanten)', 'Überlebende: 0 von 8 Mutanten']) {
  assert.deepEqual(rotBeleg({ ...NEU, text }), { rot: [], gelb: [] }, `Mutantenbeleg genügt, neue Datei meldet schon neuerTestBasisHinweise: ${text}`)
  const h = rotBeleg({ ...ERWEITERT, text })
  assert.equal(h.rot.length, 0)
  assert.match(h.gelb[0], /Erweiterter Test tools\/x\.test\.mjs/, 'erweiterter Test: Hinweis')
}
assert.equal(rotBeleg({ ...NEU, text: 'Mutanten geplant.\nDer Knopf ist rot.' }).rot.length, 1, 'Mutant und rot in verschiedenen Zeilen sind kein Beleg')
assert.equal(rotBeleg({ ...NEU, text: 'Ohne Adresse fehlt der Weg.' }).rot.length, 1, '„ohne … fehlt“ ist kein Beleg')
assert.equal(rotBeleg({ ...NEU, text: 'An der Basis schlägt fehl: Fall 2' }).rot.length, 0, '„schlägt fehl“ zählt als rot')
assert.equal(rotBeleg({ ...NEU, text: 'Basis ist zug.\nDer Knopf ist rot.' }).rot.length, 1, 'Basis und rot in verschiedenen Zeilen sind kein Beleg')
assert.deepEqual(testsMitPruefling('A\tpipeline/check-y.ts\nM\tpipeline/lib/y.ts', '', () => "import { y } from './lib/y.ts'"), [{ status: 'A', pfad: 'pipeline/check-y.ts' }], 'check-Dateien sind Tests')

// Verdrahtung: neu importierter Name wird in einer bestehenden Datei gerufen
const RUF = block('pipeline/bau/b.ts', "import { neu, type T } from './neu.ts'", '  neu(titles)')
const NS = 'M\tpipeline/bau/b.ts\nA\tpipeline/bau/neu.ts'
assert.match(verdrahtungHinweise({ nameStatus: NS, diff: RUF })[0], /pipeline\/bau\/b\.ts: neuer Aufruf neu ohne Mutant/)
const LISTE = block('tools/mutationen/l.json', '  "datei": "pipeline/bau/b.ts",')
assert.deepEqual(verdrahtungHinweise({ nameStatus: `${NS}\nA\ttools/mutationen/l.json`, diff: RUF + LISTE }), [], 'Mutant in der Datei: kein Hinweis')
assert.deepEqual(verdrahtungHinweise({ nameStatus: 'A\tpipeline/bau/b.ts', diff: RUF }), [], 'neue Datei: kein Hinweis')
assert.deepEqual(verdrahtungHinweise({ nameStatus: NS, diff: block('pipeline/bau/b.ts', "import { neu } from './neu.ts'", 'const x = neu') }), [], 'nur Import ohne Aufruf: kein Hinweis')
assert.deepEqual(verdrahtungHinweise({ nameStatus: NS, diff: block('pipeline/bau/b.ts', "import { neu } from 'paket'", 'neu(1)') }), [], 'Paket-Import: kein Hinweis')
assert.match(verdrahtungHinweise({ nameStatus: NS, diff: block('pipeline/bau/b.ts', "import { a as neu } from '../c.ts'", 'neu(1)') })[0], /Aufruf neu /, 'umbenannter Import zählt unter dem neuen Namen')

console.log('pr-vorpruefung-rotbeleg.test: ok')
