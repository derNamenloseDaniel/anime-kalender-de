/** Test für tools/daten-detektiv/regeln-titel.ts, Regel DD-25 (`synopsisFehlt`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { synopsisFehlt } from './daten-detektiv/regeln-titel.ts'

const titel = (id, extra = {}) => ({ id, slug: `t${id}`, titleDe: `Titel ${id}`, jpYear: 2020, episodes: 12, streams: [], ...extra })

const b = {
  titles: [
    titel(1), // Handlung da, aniSearch hat auch eine: kein Treffer, nicht im Nenner
    titel(2), // Handlung da, aniSearch hat keine: kein Treffer, nicht im Nenner
    titel(3), // keine Handlung, aniSearch hat eine: Treffer
    titel(4, { titleDe: undefined, titleRomaji: 'Yon', jpYear: 2019, episodes: 24 }), // Treffer, Name aus Romaji
    titel(5), // keine Handlung, aniSearch hat keine: kein Treffer, aber im Nenner
    titel(6), // dito
    titel(7), // dito
  ],
  synopsen: new Set([1, 2, 99]),
  anisearchBeschreibung: new Set([1, 3, 4, 98]),
}
const r = synopsisFehlt(b)
assert.equal(r.id, 'DD-25')
assert.deepEqual(r.treffer.map((t) => t.schluessel), ['3', '4'], 'nur Titel ohne ausgelieferte Handlung, zu denen aniSearch eine Beschreibung hat')
assert.equal(r.geprueft, 5, 'Nenner = Titel ohne Handlung (3, 4, 5, 6, 7), nicht alle 7 und nicht nur die Treffer')
assert.match(r.name, /\(5 ohne Handlung\)$/, 'Name nennt die Zahl der Titel ohne Handlung')
assert.equal(r.treffer[0].ort, '/t/t3/')
assert.equal(r.treffer[1].ort, '/t/t4/')
assert.equal(r.treffer[0].text, 'Titel 3 (2020, 12 Fg.): keine Handlung ausgeliefert, data/anisearch.json hat eine deutsche Beschreibung')
assert.equal(r.treffer[1].text, 'Yon (2019, 24 Fg.): keine Handlung ausgeliefert, data/anisearch.json hat eine deutsche Beschreibung')

/* Alle haben eine Handlung: nichts zu melden, Nenner 0, Name mit 0. */
const alle = synopsisFehlt({ titles: [titel(1), titel(2)], synopsen: new Set([1, 2]), anisearchBeschreibung: new Set([1, 2]) })
assert.deepEqual(alle.treffer, [])
assert.equal(alle.geprueft, 0)
assert.match(alle.name, /\(0 ohne Handlung\)$/)

console.log('daten-detektiv-dd25-synopsis: ok')
