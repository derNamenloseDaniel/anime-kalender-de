/** Test für pipeline/lib/ca-termine.ts und DD-26 (`terminMitCa`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { caTermine, ursacheZahl, ursacheTag } from '../pipeline/lib/ca-termine.ts'
import { terminMitCa } from './daten-detektiv/regeln-termine.ts'

const release = (slug, extra = {}) => ({ slug, name: `Name ${slug}`, platform: 'netflix', releaseType: 'weekly', schedule: {}, ...extra })
const ev = (slug, date, extra = {}) => ({ releaseSlug: slug, date, ...extra })

const releases = [
  release('pauschale', { schedule: { episodeCount: 12, episodeCountAssumed: true, observed: { 1: '2026-12-06', 2: '2026-12-13' } } }),
  release('anisearch', { schedule: { episodeCount: 12, episodeCountAssumed: true, episodeCountSource: 'anisearch' } }),
  release('hand', { schedule: { episodeCount: 11, episodeCountAssumed: true } }),
  release('nur-tag', { schedule: {} }),
  release('batch-tag', { releaseType: 'batch', schedule: { estimated: true } }),
  release('fernsehen', { platform: 'tv', schedule: { episodeCountAssumed: true } }),
  release('belegt', { schedule: { episodeCount: 12 } }),
  release('zu-spaet', { schedule: { episodeCountAssumed: true } }),
  release('zu-frueh', { schedule: { episodeCountAssumed: true } }),
  release('mit-zeit', { schedule: {} }),
]
const events = [
  ev('pauschale', '2026-12-20', { episodeCountAssumed: true }),
  ev('pauschale', '2026-12-27', { episodeCountAssumed: true }),
  ev('anisearch', '2026-12-21', { episodeCountAssumed: true }),
  ev('hand', '2026-12-22', { episodeCountAssumed: true }),
  ev('nur-tag', '2026-12-23', { estimated: true }),
  ev('batch-tag', '2026-12-24', { estimated: true }),
  ev('fernsehen', '2026-12-25', { episodeCountAssumed: true }),
  ev('belegt', '2026-12-26'),
  ev('zu-spaet', '2027-01-04', { episodeCountAssumed: true }),
  ev('zu-frueh', '2026-12-19', { episodeCountAssumed: true }),
  ev('mit-zeit', '2026-12-28', { estimated: true, time: '10:00' }),
]
const heute = '2026-12-20'

const { geprueft, funde } = caTermine(releases, events, heute)
const schluessel = funde.map((f) => f.schluessel).sort()
assert.deepEqual(schluessel, ['anisearch#zahl', 'batch-tag#tag', 'hand#zahl', 'nur-tag#tag', 'pauschale#zahl'], 'Zahl und Tag, ohne TV-Zahl, ohne belegte, ohne Termine außerhalb des Fensters, ohne Termin mit Uhrzeit')
assert.equal(geprueft, 8, 'Releases mit Terminen im Fenster (ohne zu-spaet und zu-frueh)')

const pauschale = funde.find((f) => f.schluessel === 'pauschale#zahl')
assert.equal(pauschale.termine, 2)
assert.equal(pauschale.erster, '2026-12-20', 'Fensteranfang zählt mit')
assert.match(pauschale.ursache, /zwölf angenommen/)
assert.match(pauschale.ursache, /belegt bis Folge 2 am 2026-12-13/)
assert.match(funde.find((f) => f.schluessel === 'anisearch#zahl').ursache, /aniSearch führt die Zahl nur vorläufig/)
assert.match(funde.find((f) => f.schluessel === 'hand#zahl').ursache, /von Hand angenommen/)
assert.match(funde.find((f) => f.schluessel === 'nur-tag#tag').ursache, /Wochentag fortgeschrieben; keine Folge je gesichtet/)
assert.match(funde.find((f) => f.schluessel === 'batch-tag#tag').ursache, /Starttag abgeleitet/)
assert.equal(ursacheZahl(releases[0]), ursacheZahl(releases[0]))
assert.ok(ursacheTag(releases[3]).includes('Nachsehen'))

const rand = caTermine([release('r'), release('s')], [ev('r', '2027-01-03', { episodeCountAssumed: true }), ev('s', '2027-01-04', { episodeCountAssumed: true })], heute)
assert.deepEqual(rand.funde.map((f) => f.slug), ['r'], 'heute + 14 Tage zählt mit, der Tag danach nicht')
assert.deepEqual(caTermine(releases, events, heute, 3).funde.map((f) => f.schluessel).sort(), ['anisearch#zahl', 'hand#zahl', 'nur-tag#tag', 'pauschale#zahl'], 'kleineres Fenster: heute + 3 Tage = 23.12. zählt mit')

const dd = terminMitCa({ heute, releases, events })
assert.equal(dd.id, 'DD-26')
assert.equal(dd.treffer.length, 5)
assert.equal(dd.geprueft, 8)
assert.match(dd.treffer.find((t) => t.schluessel === 'pauschale#zahl').text, /Name pauschale \(netflix\): 2 Termin\(e\) ab 2026-12-20 mit „≈“ auf der Folgenzahl — zwölf angenommen/)
assert.match(dd.treffer.find((t) => t.schluessel === 'nur-tag#tag').text, /auf dem Tag/)
assert.equal(dd.treffer[0].ort, `/r/${dd.treffer[0].schluessel.split('#')[0]}/`)

console.log('ca-termine.test: ok')
