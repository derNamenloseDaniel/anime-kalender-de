/** Test zu tools/pr-vorpruefung-diffgroesse.mjs: Dateiobjekte aus git diff und Größengrenze des Prüfers. */
import assert from 'node:assert/strict'
import { dateienAusDiff, diffGroesseRot, quellenDesPruefers } from './pr-vorpruefung-diffgroesse.mjs'

const kopf = (p) => `diff --git a/${p} b/${p}\n`
const neu = (p, text) => `${kopf(p)}new file mode 100644\n--- /dev/null\n+++ b/${p}\n@@ -0,0 +1 @@\n+${text}\n`

const DIFF = [
  neu('tools/a b.mjs', 'eins').replace('+++ b/tools/a b.mjs', '+++ b/tools/a b.mjs\t'), // git hängt bei Leerzeichen im Pfad einen Tabulator an
  `${kopf('weg.txt')}deleted file mode 100644\n--- a/weg.txt\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-x\n-y\n`,
  'diff --git a/alt.md b/neu.md\nsimilarity index 90%\nrename from alt.md\nrename to neu.md\n--- a/alt.md\n+++ b/neu.md\n@@ -1 +1 @@\n-x\n+z\n',
  `${kopf('bild.png')}index 1..2 100644\nBinary files a/bild.png and b/bild.png differ\n`,
].join('')
assert.deepEqual(dateienAusDiff(DIFF), [
  { filename: 'tools/a b.mjs', status: 'added', patch: '@@ -0,0 +1 @@\n+eins', additions: 1, deletions: 0 },
  { filename: 'weg.txt', status: 'removed', patch: '@@ -1,2 +0,0 @@\n-x\n-y', additions: 0, deletions: 2 },
  { filename: 'neu.md', previous_filename: 'alt.md', status: 'renamed', patch: '@@ -1 +1 @@\n-x\n+z', additions: 1, deletions: 1 },
  { filename: 'bild.png', status: 'modified', patch: '', additions: 0, deletions: 0 },
])

const inhalt = () => null
const pruefe = (diff) => diffGroesseRot(diff, [], inhalt)
assert.deepEqual(pruefe(neu('tools/a.mjs', 'x'.repeat(390_000))), [], 'unter der Grenze (400000 Byte)')
const zuGross = pruefe(neu('tools/klein.mjs', 'y') + neu('tools/gross.mjs', 'x'.repeat(401_000)))
assert.equal(zuGross.length, 1, 'über der Grenze rot')
assert.match(zuGross[0], /Grenze 400 KB .*Größte Dateien: tools\/gross\.mjs \(401 KB\), tools\/klein\.mjs/)
const daten = neu('public/data/titles.json', 'x'.repeat(900_000))
assert.deepEqual(pruefe(daten), [], 'Erzeugnisse werden wie beim Prüfer gestubbt')
const gemischt = pruefe(daten + neu('tools/gross.mjs', 'x'.repeat(401_000)))
assert.doesNotMatch(gemischt[0], /titles\.json/, 'gestubbte Dateien stehen nicht unter den größten')
const viele = pruefe(Array.from({ length: 7 }, (_, i) => neu(`tools/g${i}.mjs`, 'x'.repeat(60_000 + i * 1000))).join(''))
assert.match(viele[0], /g6\.mjs \(66 KB\), tools\/g5\.mjs .*g2\.mjs \(62 KB\)\.$/, 'die fünf größten, größte zuerst')

/* Der Prüfer liest die Quellen-Liste von main: Eine erst im PR eingetragene Datendatei bleibt ungekürzt (PR 8149, 25.12.2026). */
const amMain = (zeilen) => quellenDesPruefers((objekt) => (objekt === 'origin/main:tools/quellen-liste.sh' ? `QUELLEN=(\n${zeilen}\n)\n` : 'QUELLEN=(\n  data/neu.json\n)\n'))
const neueDaten = neu('data/neu.json', 'x'.repeat(900_000))
assert.match(diffGroesseRot(neueDaten, amMain('  data/alt.json'), inhalt)[0], /quellen-liste\.sh auf main steht\. Größte Dateien: data\/neu\.json/, 'Zeile fehlt auf main: rot')
assert.deepEqual(diffGroesseRot(neueDaten, amMain('  data/neu.json'), inhalt), [], 'Zeile steht auf main: gekürzt')
assert.equal(quellenDesPruefers(() => null), null, 'main nicht lesbar: keine Liste')

console.log('pr-vorpruefung-diffgroesse.test: ok')
