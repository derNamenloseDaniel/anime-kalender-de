/**
 * Test für `tools/ladezeiten-grenzen.mjs`: Grenze = Median × 1,5; Urteil bei Gleichstand, Überschreitung und fehlendem Wert.
 */
import assert from 'node:assert/strict'
import { MEDIAN_HEUTE, grenzeVon, urteile } from './ladezeiten-grenzen.mjs'

const erster = (zahlen) => zahlen[0]
const namen = Object.keys(MEDIAN_HEUTE)
assert.ok(namen.includes('Kalender sichtbar') && namen.includes('Panel auf'), 'Pflicht-Messgrößen fehlen')
assert.equal(grenzeVon(100), 150)

const aufGrenze = new Map(namen.map((n) => [n, [grenzeVon(MEDIAN_HEUTE[n])]]))
assert.ok(urteile(aufGrenze, erster).every((u) => u.ok), 'genau auf der Grenze ist erlaubt')

const darueber = new Map(namen.map((n) => [n, [grenzeVon(MEDIAN_HEUTE[n]) + 1]]))
assert.ok(urteile(darueber, erster).every((u) => !u.ok), 'eine Millisekunde darüber ist zu langsam')

const fehlt = new Map(aufGrenze)
fehlt.delete(namen[0])
assert.equal(urteile(fehlt, erster)[0].ok, false, 'eine nicht gemessene Größe ist nie grün')
// Messtag-Tabelle und gerundete Grenzen als feste Zahlen (K37): wer neu misst, trägt Median und Grenze hier mit ein.
// 101 × 1,5 = 151,5 und 127 × 1,5 = 190,5 laufen in die Rundung (kaufmännisch auf).
const SOLL = {
  'Kalender sichtbar': [896, 1344],
  'Woche → Monat': [84, 126],
  'Monat → Woche': [136, 204],
  'Woche vor': [90, 135],
  'Woche zurück': [136, 204],
  'Filter auf': [101, 152],
  'Panel auf': [127, 191],
}
const leer = urteile(new Map(), erster)
assert.deepEqual(Object.fromEntries(leer.map((u) => [u.name, [u.heute, u.grenze]])), SOLL)
assert.equal(grenzeVon(101), 152, 'x,5 wird aufgerundet')

// Form eines Urteils: Name, gemessener Median, Grenze, Messtag-Wert, Urteil.
const einzeln = new Map([['Panel auf', [191]]])
assert.deepEqual(urteile(einzeln, erster).find((u) => u.name === 'Panel auf'), { name: 'Panel auf', median: 191, grenze: 191, heute: 127, ok: true })
console.log('ladezeiten-grenzen.test: ok')
