// Umbau-Beleg „Ausgabe gleich“: die ausgelagerte `glatt()` liefert auf denselben Eingaben dieselbe Ausgabe wie die alte Inline-Fassung
// aus `bau-vergleich.mjs` (hier wörtlich als Referenz). Dazu feste Sollwerte für ISO-Zeitstempel und Dauer.
import assert from 'node:assert/strict'
import { glatt } from './bau-vergleich-glatt.mjs'

const alt = (s) =>
  s.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, '<zeit>').replace(/\d+(\.\d+)?\s?(ms|s)\b/g, '<dauer>')

const eingaben = [
  '"at": "2026-12-05T01:30:00.123Z"',
  '"at": "2026-12-05T01:30:00Z"',
  'fertig in 12.5 s und 300ms',
  'BEGIN:VEVENT\r\nDTSTAMP:20261205T013000Z\r\nDTSTART:20261201T100000Z\r\nEND:VEVENT\r\n',
  'nichts zu glätten',
]
for (const e of eingaben) assert.equal(glatt(e), alt(e))

assert.equal(glatt('"at": "2026-12-05T01:30:00.123Z"'), '"at": "<zeit>"')
assert.equal(glatt('"at": "2026-12-05T01:30:00Z"'), '"at": "<zeit>"')
assert.equal(glatt('fertig in 12.5 s und 300ms'), 'fertig in <dauer> und <dauer>')
console.log('bau-vergleich-glatt ok')
