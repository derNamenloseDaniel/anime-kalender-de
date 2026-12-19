/**
 * Test für tools/handy-tempo-auswerten.mjs (reine Logik, kein Browser): Argumente lesen und Ausgabezeilen, jeweils gegen Soll-Literale.
 */
import assert from 'node:assert/strict'
import { argsLesen, kopfZeile, aktionsZeile } from './handy-tempo-auswerten.mjs'

// Argumente: Vorgaben und gesetzte Werte
assert.deepEqual(argsLesen([]), { dist: undefined, n: 5, drossel: 4 })
assert.deepEqual(argsLesen(['--dist', 'dist', '--n', '3', '--drossel', '2']), { dist: 'dist', n: 3, drossel: 2 })
assert.deepEqual(argsLesen(['--n', '1']), { dist: undefined, n: 1, drossel: 4 })
assert.deepEqual(argsLesen(['--drossel', '6', '--dist', 'build']), { dist: 'build', n: 5, drossel: 6 })

// Kopfzeile
assert.equal(kopfZeile('dist', 4, 5), 'dist · Pixel 7 · 4× CPU · 5 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')
assert.equal(kopfZeile('https://anime-kalender.de/', 2, 1), 'https://anime-kalender.de/ · Pixel 7 · 2× CPU · 1 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')

// Zeile je Aktion: Median (mittlerer Wert der sortierten Liste), Streuung der Stabil-Zeit
const r = (reaktion, stabil, lange, langeSumme, langeMax, knoten) => ({ reaktion, stabil, lange, langeSumme, langeMax, knoten })
assert.equal(
  aktionsZeile('Panel auf', [r(152, 700, 1, 150, 150, 900), r(304, 800, 1, 300, 300, 900), r(352, 750, 2, 400, 352, 901)]),
  'Panel auf      Reaktion  304 ms · stabil   750 ms (700–800) · lange Tasks 1 (Σ 300, max 300 ms) · Knoten 900',
)
assert.equal(
  aktionsZeile('Filter zu', [r(16, 40, 0, 0, 0, 800), r(24, 60, 0, 0, 0, 800)]),
  'Filter zu      Reaktion   24 ms · stabil    60 ms (40–60) · lange Tasks 0 (Σ 0, max 0 ms) · Knoten 800',
)
console.log('handy-tempo-auswerten.test: ok')
