/** Test zu `pruefungen-teilen.mjs`: beide Hälften zusammen sind alle, ohne Überschneidung; stabil; Fehlformen werden abgewiesen. */
import assert from 'node:assert/strict'
import { haelfte } from './pruefungen-teilen.mjs'

const namen = ['check-e.ts', 'check-a.ts', 'check-d.ts', 'check-b.ts', 'check-c.ts']
const eins = haelfte(namen, 1)
const zwei = haelfte(namen, 2)
assert.deepEqual(eins, ['check-a.ts', 'check-c.ts', 'check-e.ts'], 'Hälfte 1: gerade Stellen nach sortiertem Namen')
assert.deepEqual(zwei, ['check-b.ts', 'check-d.ts'], 'Hälfte 2: ungerade Stellen nach sortiertem Namen')
assert.deepEqual([...eins, ...zwei].sort(), [...namen].sort(), 'beide Hälften zusammen sind alle')
assert.equal(eins.filter((n) => zwei.includes(n)).length, 0, 'keine Überschneidung')
assert.deepEqual(haelfte([...namen].reverse(), 1), eins, 'Reihenfolge der Eingabe ändert die Teilung nicht')
assert.deepEqual(haelfte(namen, 1), eins, 'gleiche Eingabe, gleiche Teilung')
assert.deepEqual(namen, ['check-e.ts', 'check-a.ts', 'check-d.ts', 'check-b.ts', 'check-c.ts'], 'Eingabe bleibt unverändert')
assert.deepEqual(haelfte([], 1), [], 'leere Liste: leere Hälfte')
assert.deepEqual(haelfte(['x'], 1), ['x'], 'eine Prüfung: Hälfte 1')
assert.deepEqual(haelfte(['x'], 2), [], 'eine Prüfung: Hälfte 2 leer')
assert.throws(() => haelfte(namen, 3), /weder 1 noch 2/, 'Nummer 3 wird abgewiesen')
assert.throws(() => haelfte(['a', 'b', 'a'], 1), /a steht doppelt/, 'doppelter Name wird abgewiesen, sonst fiele eine Prüfung doppelt oder weg')
// Größere Liste: Summe stimmt, Hälften höchstens um eins verschieden.
const viele = Array.from({ length: 321 }, (_, i) => `check-${String(i).padStart(3, '0')}.ts`)
const [a, b] = [haelfte(viele, 1), haelfte(viele, 2)]
assert.equal(a.length + b.length, viele.length, '321 Prüfungen: Summe stimmt')
assert.ok(Math.abs(a.length - b.length) <= 1, '321 Prüfungen: Hälften gleich groß bis auf eins')
console.log('pruefungen-teilen: ok')
