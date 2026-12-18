// Test für test-lader.cjs: Reihenfolge kommt aus dem Manifest, falsche Namen werden abgewiesen.
const assert = require('node:assert/strict')
const manifest = require('./manifest.json')
const { skripteBis } = require('./test-lader.cjs')

const gruppe = manifest.content_scripts.find((c) => c.js.includes('melder.js')).js
assert.deepEqual(skripteBis('melder.js'), gruppe.slice(0, gruppe.indexOf('melder.js') + 1))
// `nur` wählt aus, ändert aber die Reihenfolge nicht (auch wenn der Test sie anders nennt)
assert.deepEqual(skripteBis('melder.js', { nur: ['melder.js', 'box.js'] }), ['box.js', 'melder.js'])
assert.throws(() => skripteBis('melder.js', { nur: ['netflix-bericht.js'] }), /nicht vor melder\.js/)
assert.throws(() => skripteBis('gibt-es-nicht.js'), /keiner content_scripts-Gruppe/)

// Amazon-Quellen: Reihenfolge = Manifest, keine eigene Liste
const { amazonQuellen, amazonQuelltext } = require('./test-lader.cjs')
const { readFileSync } = require('node:fs')
const seite = manifest.content_scripts.find((c) => c.js.includes('amazon.js')).js
assert.deepEqual(amazonQuellen(), seite.filter((d) => d.startsWith('amazon')))
assert.ok(amazonQuellen().length >= 2 && amazonQuellen().at(-1) === 'amazon.js', 'amazon.js steht zuletzt, davor die Teile')
assert.deepEqual(amazonQuellen('amazon-leser.js'), ['amazon-leser.js'])
assert.equal(amazonQuelltext(), amazonQuellen().map((d) => readFileSync(`${__dirname}/${d}`, 'utf8')).join(''))
// eine andere Reihenfolge im Manifest schlägt sofort durch (Dateien gibt es alle)
const gedreht = { content_scripts: [{ js: ['amazon.js', 'amazon-knopf-zeichnen.js'] }] }
assert.deepEqual(amazonQuellen('amazon.js', { inhalt: gedreht }), ['amazon.js', 'amazon-knopf-zeichnen.js'])
// fehlende Datei, unbekannte Datei, Gruppe ohne Amazon-Quelle: klarer Fehler, nie still leer
const fehlt = { content_scripts: [{ js: ['amazon-gibt-es-nicht.js', 'amazon.js'] }] }
assert.throws(() => amazonQuellen('amazon.js', { inhalt: fehlt }), /amazon-gibt-es-nicht\.js aus manifest\.json fehlt/)
// die Dateien müssen im angegebenen Ordner liegen (ein Ordner ohne sie: Fehler)
assert.throws(() => amazonQuellen('amazon.js', { ordner: `${__dirname}/../tools` }), /fehlt im Ordner/)
assert.equal(amazonQuelltext('amazon-leser.js'), readFileSync(`${__dirname}/amazon-leser.js`, 'utf8'))
assert.throws(() => amazonQuellen('gibt-es-nicht.js'), /keiner content_scripts-Gruppe/)
assert.throws(() => amazonQuellen('melder.js'), /keine Amazon-Quelle/)
console.log('test-lader.test: ok')
