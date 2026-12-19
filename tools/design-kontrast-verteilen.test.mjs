/**
 * Die erzeugte Kontrasttabelle (docs/wissen/design-regeln/3-kontrast-erzeugt-teil-2.md und -teil-3.md) wird auf zwei Teile
 * verteilt, jeder höchstens 5 KB: nichts geht verloren, nichts doppelt, die Marken stehen am Anfang des ersten und am Ende des zweiten.
 */
import assert from 'node:assert/strict'
import { verteile } from './design-kontrast.mjs'

const zeilen = Array.from({ length: 120 }, (_, i) => `| zeile-${i} | ${'x'.repeat(40)} | 4.5 |`)
const text = zeilen.join('\n')
const [a, b] = verteile(text, 'KOPF-A\n<!-- kontrast-tabelle:anfang -->', 'KOPF-B\n', '\nNACH\n')

assert.ok(Buffer.byteLength(a) <= 5000, `Teil 1 zu groß: ${Buffer.byteLength(a)}`)
assert.ok(Buffer.byteLength(b) <= 5120, `Teil 2 zu groß: ${Buffer.byteLength(b)}`)
assert.ok(a.startsWith('KOPF-A\n<!-- kontrast-tabelle:anfang -->\n'), 'Anfang-Marke im ersten Teil')
assert.ok(b.endsWith('<!-- kontrast-tabelle:ende -->\nNACH\n'), 'Ende-Marke im zweiten Teil')
const inA = a.split('\n').filter((z) => z.startsWith('| zeile-'))
const inB = b.split('\n').filter((z) => z.startsWith('| zeile-'))
assert.deepEqual([...inA, ...inB], zeilen, 'jede Zeile genau einmal, in der Reihenfolge')
assert.ok(inA.length > 0 && inB.length > 0, 'beide Teile haben Zeilen')

// Kurze Tabelle: alles im ersten Teil, der zweite hat nur Kopf und Ende-Marke.
const [kurzA, kurzB] = verteile('| a |\n| b |', 'K\n<!-- kontrast-tabelle:anfang -->', 'L\n', '\n')
assert.ok(kurzA.includes('| a |\n| b |'), 'kurze Tabelle bleibt im ersten Teil')
assert.ok(!kurzB.includes('| a |'), 'zweiter Teil ohne Zeilen')
console.log('design-kontrast-verteilen: ok')
