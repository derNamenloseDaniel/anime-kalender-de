/**
 * Gegenprobe zu `tools/tests-alle.mjs`: Jeder Test dort läuft unter der Bestandssperre (`tools/bestand-sperre.cjs`).
 * Dieser Test liest `public/data` und muss abgelehnt werden; fehlt die Sperre im Lauf, ist er selbst rot.
 * Aufruf: `node tools/sperre-in-tests-alle.test.mjs` (allein, ohne Sperre, rot; grün nur über `tests-alle`).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OHNE_LESER_WORKFLOWS } from './sperre-umgebung.mjs'

assert.throws(() => readFileSync('public/data/titles.json'), /darf den gebauten Bestand nicht lesen/, 'tests-alle muss die Bestandssperre laden')
// 22.12.2026: Auch die Bot-Dateien, deren Bewegung den Beleg „check:workflows grün“ nicht entwertet, sind im Lauf gesperrt; sonst wäre die Ausnahme nur behauptet.
for (const pfad of OHNE_LESER_WORKFLOWS) assert.throws(() => readFileSync(pfad), /gilt für check:workflows als ungelesen/, `tests-alle sperrt ${pfad}`)
console.log('sperre-in-tests-alle.test: ok')
