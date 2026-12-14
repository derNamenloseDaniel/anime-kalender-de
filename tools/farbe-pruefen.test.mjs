/**
 * Gegenprobe zu `tools/farbe-pruefen.mjs` (14.12.2026): bekannte Kontraste, Simulation behält Grau, Abstand trennt Gleiches von Verschiedenem.
 */
import assert from 'node:assert/strict'
import { abstandOklab, kontrast, kontrastJeSicht, simuliere } from './farbe-pruefen.mjs'

// Schwarz auf Weiß 21:1, gleiche Farbe 1:1 (Definition der Formel).
assert.ok(Math.abs(kontrast('#000000', '#ffffff') - 21) < 0.01)
assert.equal(kontrast('#777777', '#777777'), 1)
// Spezifikationsbeispiel WCAG 1.4.11: Gelb #FFF000 auf Weiß rund 1,2:1.
assert.ok(Math.abs(kontrast('#fff000', '#ffffff') - 1.2) < 0.05)
// Spezifikationsbeispiel: #787878 auf Weiß rund 4,5:1; #949494 rund 3:1.
assert.ok(Math.abs(kontrast('#949494', '#ffffff') - 3) < 0.05)
// Kurzform und Großschreibung.
assert.equal(kontrast('#FFF', '#000'), kontrast('#ffffff', '#000000'))

// Simulation: Grau bleibt Grau (Zeilensumme 1), Schwarz/Weiß unverändert.
for (const s of ['protanopie', 'deuteranopie', 'tritanopie']) {
  assert.equal(simuliere('#ffffff', s), '#ffffff')
  assert.equal(simuliere('#000000', s), '#000000')
  const g = simuliere('#808080', s)
  assert.ok([1, 3, 5].every((i) => Math.abs(parseInt(g.slice(i, i + 2), 16) - 128) <= 1), `${s}: ${g}`)
}
// Rot und Grün gleicher Helligkeit rücken unter Rot-Grün-Schwäche zusammen.
assert.ok(abstandOklab('#c0392b', '#2e8b57') > abstandOklab(simuliere('#c0392b', 'deuteranopie'), simuliere('#2e8b57', 'deuteranopie')))

// Abstand: gleiche Farbe 0, verschiedene deutlich über 8.
assert.equal(abstandOklab('#ffd23f', '#ffd23f'), 0)
assert.ok(abstandOklab('#ffd23f', '#a8873a') > 8)
assert.deepEqual(Object.keys(kontrastJeSicht('#fff', '#000')), ['normal', 'protanopie', 'deuteranopie', 'tritanopie'])

// Gewählte Verpasst-Töne (14.12.2026) halten ihre Schwellen in beiden Themen.
const stufen = [
  ['#ffd23f', '#151922', 3], ['#ffd23f', '#0d0f14', 3], ['#a8873a', '#151922', 4.5], ['#a8873a', '#0d0f14', 4.5], ['#0d0f14', '#ffd23f', 4.5],
  ['#8f5f00', '#ffffff', 4.5], ['#8f5f00', '#f5f4f0', 3], ['#a08a3a', '#ffffff', 3], ['#a08a3a', '#f5f4f0', 3], ['#76662d', '#ffffff', 4.5],
]
for (const [v, h, min] of stufen) assert.ok(kontrast(v, h) >= min, `${v} auf ${h}: ${kontrast(v, h).toFixed(2)} < ${min}`)
console.log('farbe-pruefen: ok')
