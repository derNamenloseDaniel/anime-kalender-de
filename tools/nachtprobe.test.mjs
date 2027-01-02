/** Die Nachtprobe selbst (`tools/uhr-mitternacht.mjs`): jeder Werkzeugtest mit Uhr-Vorgabe muss auch um 00:05 Berlin grün sein. */
import assert from 'node:assert/strict'
import { auswahl, fahre } from './uhr-mitternacht.mjs'

const echte = auswahl()
for (const anlass of ['zug-fahrt.test.mjs', 'zug-fahrt-schnell.test.mjs']) assert.ok(echte.includes(anlass), `${anlass} fehlt in der Auswahl`)
assert.deepEqual(await fahre(echte), [], 'um 00:05 Berlin rote Tests (Ausgabe oben): feste Zeit an den Aufruf geben')
console.log(`nachtprobe: ${echte.length} Tests auch um 00:05 Berlin grün`)
