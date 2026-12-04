/** Test für tools/daten-detektiv/regeln-quellen.ts, DD-12 (`dubGegenZweitquelle`): der Treffertext nennt den Grund, der den Widerspruch ausgelöst hat; die Entscheidung (Treffer, Nenner) bleibt. Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { dubGegenZweitquelle } from './daten-detektiv/regeln-quellen.ts'

const stream = (platform, url, extra = {}) => ({ platform, url, dub: true, ...extra })
const titel = (id, platform, url, extra = {}) => ({ id, titleDe: `T${id}`, jpYear: 2020, episodes: 12, streams: [stream(platform, url)], ...extra })
const motn = (titleId, platform, von, bis) => ({ titleId, platform, deutsch: false, von, bis, stand: '2026-11-01' })
const cr = (seriesId) => ({ seriesId, deutschImAngebot: false, staffeln: [{ name: 'Staffel 1', deutsch: 0, folgen: 12 }] })
const CR = (id) => `https://www.crunchyroll.com/series/${id}`
const NF = (id) => `https://www.netflix.com/title/${id}`

const bestand = {
  titles: [
    titel(1, 'netflix', NF(1)), // nur MotN, ganz
    titel(2, 'netflix', NF(2)),
    titel(3, 'crunchyroll', CR('S3')), // nur CR-Katalog, MotN meldet nur einen Teilbereich
    titel(4, 'crunchyroll', CR('S4')),
    titel(5, 'crunchyroll', CR('S5')), // nur CR-Katalog, ohne MotN
    titel(6, 'crunchyroll', CR('S6')),
    titel(7, 'crunchyroll', CR('S7')), // beide
    titel(8, 'crunchyroll', CR('S8')),
    titel(9, 'netflix', NF(9)), // MotN nur Teilbereich, keine zweite Quelle: kein Widerspruch
    titel(10, 'netflix', NF(10)),
    titel(11, 'crunchyroll', CR('S11')), // CR-Widerspruch, aber Handbeleg darüber
    titel(12, 'netflix', NF(12)), // MotN sagt Deutsch: kein Widerspruch
    titel(13, 'netflix', NF(13)),
    { ...titel(14, 'netflix', NF(14)), streams: [stream('netflix', NF(14), { dubRanges: [[1, 3]] })] }, // Teilbereich mit Deutsch ausgewiesen
    { ...titel(15, 'netflix', NF(15)), streams: [stream('netflix', NF(15), { dubRanges: [[1, 3]] })] },
    titel(16, 'crunchyroll', CR('S16')), // CR bietet Deutsch an: kein Widerspruch
    titel(17, 'crunchyroll', CR('S17')),
    titel(18, 'crunchyroll', CR('S18')), // MotN ganz, CR bietet Deutsch an: nur MotN nennen
    titel(19, 'crunchyroll', CR('S19')),
  ],
  motnTonspur: [
    motn(1, 'netflix', 1, 12), motn(2, 'netflix', 1, 12),
    motn(3, 'crunchyroll', 1, 6), motn(4, 'crunchyroll', 3, 12),
    motn(7, 'crunchyroll', 1, 12), motn(8, 'crunchyroll', 1, 12),
    motn(9, 'netflix', 1, 6), motn(10, 'netflix', 2, 12),
    { ...motn(12, 'netflix', 1, 12), deutsch: true }, { ...motn(13, 'netflix', 1, 12), deutsch: true },
    motn(14, 'netflix', 1, 12), motn(15, 'netflix', 1, 12),
    motn(18, 'crunchyroll', 1, 12), motn(19, 'crunchyroll', 1, 12),
  ],
  crDub: [cr('S3'), cr('S4'), cr('S5'), cr('S6'), cr('S7'), cr('S8'), cr('S11'),
    { ...cr('S16'), deutschImAngebot: true }, { ...cr('S17'), deutschImAngebot: true },
    { ...cr('S18'), deutschImAngebot: true }, { ...cr('S19'), deutschImAngebot: true }],
  dubConfirmed: new Map([['11|crunchyroll', true]]),
  urteile: new Map(),
}
const r = dubGegenZweitquelle(bestand)
const text = (k) => r.treffer.find((t) => t.schluessel === k)?.text ?? ''
const nurMotn = (k) => /MotN-Tonspur/.test(text(k)) && !/CR-Katalog/.test(text(k))
const nurCr = (k) => /CR-Katalog/.test(text(k)) && !/MotN-Tonspur/.test(text(k))

// Entscheidung unverändert: gleiche Treffer, gleicher Nenner
assert.equal(r.id, 'DD-12')
assert.deepEqual(r.treffer.map((t) => t.schluessel), ['1|netflix', '2|netflix', '3|crunchyroll', '4|crunchyroll', '5|crunchyroll', '6|crunchyroll', '7|crunchyroll', '8|crunchyroll', '18|crunchyroll', '19|crunchyroll'])
assert.equal(r.geprueft, 19, 'Nenner: jeder Weg mit mindestens einer Zweitquelle')
assert.match(r.name, /\(1 weitere/)

// Text nennt den auslösenden Grund
for (const k of ['1|netflix', '2|netflix']) assert.ok(nurMotn(k), `${k}: nur MotN: ${text(k)}`)
for (const k of ['3|crunchyroll', '4|crunchyroll']) assert.ok(nurCr(k), `${k}: MotN-Teilbereich löst nichts aus, nur CR nennen: ${text(k)}`)
for (const k of ['5|crunchyroll', '6|crunchyroll']) assert.ok(nurCr(k), `${k}: nur CR: ${text(k)}`)
for (const k of ['7|crunchyroll', '8|crunchyroll']) assert.ok(/MotN-Tonspur/.test(text(k)) && /CR-Katalog/.test(text(k)), `${k}: beide nennen: ${text(k)}`)
for (const k of ['18|crunchyroll', '19|crunchyroll']) assert.ok(nurMotn(k), `${k}: CR bietet Deutsch an, nur MotN nennen: ${text(k)}`)
assert.match(text('1|netflix'), /Folgen 1–12, Stand 2026-11-01/)
assert.match(text('3|crunchyroll'), /Staffel 1: 0\/12/)
console.log('daten-detektiv-dd12-quelle.test: ok')
