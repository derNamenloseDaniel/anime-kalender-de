/** Test für tools/regex-last.mjs: Mutationsprobe mit dem alten Ausdruck aus Fall 1b (prime-seitentitel.js, 16.12.2026) und Bestandsliste. */
import assert from 'node:assert/strict'
import { feindlicheEingaben, pruefeDateien, pruefeMuster, quellDateien, regexFunde, zuPruefen } from './regex-last.mjs'

const ALT = String.raw`/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i`
const datei = 'extension/probe.js'
const lauf = (code, bekannt = []) => pruefeDateien([datei], { texte: { [datei]: code }, bekannt })

// Mutationsprobe: der alte, quadratische Ausdruck muss rot werden, mit Zeile.
const alt = lauf(`const x = 1\nconst R = ${ALT}\n`)
assert.equal(alt.gesehen, 1)
assert.equal(alt.neu.length, 1, 'alter Ausdruck aus Fall 1b ist ein neuer Überschreiter')
assert.equal(alt.neu[0].zeile, 2)
assert.equal(alt.neu[0].datei, datei)

// Gegenprobe: einfache lineare Ausdrücke bleiben grün, ebenso ein Muster, das nicht kompiliert.
assert.equal(lauf('const R = /^\\d{4}-\\d{2}$/; const S = /abc/g').neu.length, 0)
assert.equal(pruefeMuster('(', ''), null)

// `new RegExp` mit festem Muster zählt, ein dynamisches nicht.
assert.equal(lauf(`new RegExp(${JSON.stringify(ALT.slice(1, -2))}, 'i')`).neu.length, 1)
assert.equal(regexFunde('new RegExp(variable)', 'a.js').length, 0)

// Bestandsliste: bekannter Überschreiter ist nicht neu; ein Eintrag ohne Überschreitung ist veraltet.
const muster = ALT.slice(1, -2)
assert.equal(lauf(`const R = ${ALT}`, [{ datei, muster, grund: 'Probe' }]).neu.length, 0)
const veraltet = lauf('const R = /abc/', [{ datei, muster, grund: 'Probe' }])
assert.equal(veraltet.veraltet.length, 1)

// Eingaben: Leerraum und Randzeichen des Musters kommen vor, in allen drei Formen.
const eingaben = feindlicheEingaben('xyz', 100)
assert.ok(eingaben.includes(' '.repeat(100)) && eingaben.includes(`${'x'.repeat(100)}!`) && eingaben.includes(`!${'z'.repeat(100)}`))

// Umfang: Tests, Typdateien und fremde Ordner fallen heraus; der Bestand enthält die Erweiterung.
assert.equal(zuPruefen('extension/amazon.js'), true)
assert.equal(zuPruefen('shared/titles.ts'), true)
assert.equal(zuPruefen('web/src/lib/x.tsx'), true)
assert.equal(zuPruefen('shared/titles.test.ts'), false)
assert.equal(zuPruefen('extension/sub/x.js'), false)
assert.equal(zuPruefen('tools/regex-last.mjs'), false)
assert.ok(quellDateien().includes('extension/amazon.js'))
console.log('regex-last.test: ok')
