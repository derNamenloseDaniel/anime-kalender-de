/** Test der Messung `ansicht-gemeldet.mjs`: Kennzeichnung der Probedaten und jede Urteilsregel. Aufruf: node tools/ansicht-gemeldet.test.mjs */
import assert from 'node:assert/strict'
import { gemeldetFehler, mitMarke } from './ansicht-gemeldet.mjs'

const daten = mitMarke({ events: [{ releaseSlug: 'a', name: 'A' }], titles: [{ id: 1 }], von: '2026-12-21' })
assert.deepEqual(daten.events[0], { releaseSlug: 'a', name: 'A', gemeldet: 'Anime2You', sprache: 'offen' })
assert.deepEqual(daten.titles[0], { id: 1 })
assert.equal(daten.von, '2026-12-21')

const grau = [100, 100, 100]
const hell = [200, 200, 200]
const gut = {
  kachel: { l: 0, t: 0, r: 160, b: 300 },
  marke: { l: 0, t: 260, r: 90, b: 280 },
  quer: 0,
  gleich: { Ecke: [grau, grau] },
  reihe: [[grau, grau], [grau, hell]],
}
assert.deepEqual(gemeldetFehler(gut), [])
for (const marke of [{ ...gut.marke, l: -1 }, { ...gut.marke, r: 161 }, { ...gut.marke, t: -1 }, { ...gut.marke, b: 301 }]) {
  assert.deepEqual(gemeldetFehler({ ...gut, marke }), ['die Marke ragt aus der Kachel'])
}
assert.deepEqual(gemeldetFehler({ ...gut, quer: 1 }), ['die Seite läuft 1 px quer über'])
assert.deepEqual(gemeldetFehler({ ...gut, gleich: { Ecke: [grau, hell] } }), ['Ecke ändert sich durch die Marke'])
assert.deepEqual(gemeldetFehler({ ...gut, reihe: [[grau, grau]] }), ['die Marke ist nicht sichtbar'])
console.log('ansicht-gemeldet: ok (Probedaten tragen beide Marken, jede Urteilsregel schlägt an)')
