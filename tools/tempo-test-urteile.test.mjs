/**
 * Test für tools/tempo-test-urteile.mjs (N-324): Messwerte aus den roten Kettenläufen vom 12./13.12.2026 als feste Fälle.
 * - Kette filter-tempo: Maximum 1064 gegen Median 904 (Grenze 1,2 × 904 = 1084,8) → verletzt; ein guter Versuch danach macht den Test grün.
 * - Kette handy-tempo: Stabil-Zeit 80 ms (20×) gegen 41 ms (1×) → verletzt (Grenze 82); eine einzelne Lastspitze (erster Versuch schlecht) wird
 *   durch die Wiederholung aufgefangen.
 * - Echter Rückschritt bleibt rot: Drosselung wirkt nicht (41 gegen 41) bzw. Maximum nie über dem Median in allen drei Versuchen.
 * - Die Pause zwischen den Versuchen wird nur nach einem Misserfolg und genau (versuche - 1)-mal gemacht.
 */
import assert from 'node:assert/strict'
import { drosselVerstoesse, filterDesktopVerstoesse, filterHandyVerstoesse } from './tempo-test-urteile.mjs'
import { ersterGelungener } from './zeit-wiederholung.mjs'

const handyGut = () => ({
  status: 0,
  tv: { reaktion: 900, maximum: 1300, stabil: 1000, lange: 1, langeMax: 800 },
  disc: { reaktion: 20, maximum: 30, stabil: 300, lange: 0, langeMax: 0 },
})
const mit = (aendere) => {
  const h = handyGut()
  aendere(h)
  return h
}

// Grundfall grün.
assert.deepEqual(filterHandyVerstoesse(handyGut()), [])

// Kettenwert: 1064 gegen 904 -> genau die Maximum-Bedingung.
const kette = mit((h) => ((h.tv.reaktion = 904), (h.tv.maximum = 1064), (h.tv.stabil = 1000), (h.tv.langeMax = 800)))
assert.deepEqual(filterHandyVerstoesse(kette), ['Maximum ≥ 1,2 × Median'])
// Grenze: 1084 (< 1084,8) verletzt, 1085 erfüllt.
assert.equal(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 904), (h.tv.maximum = 1084)))).length, 1)
assert.deepEqual(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 904), (h.tv.maximum = 1085)))), [])

// Je Teilbedingung ein Fall, in dem nur sie entscheidet.
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.status = 1))), ['Lauf ohne Messzeilen oder Exit ≠ 0'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv = null))), ['Lauf ohne Messzeilen oder Exit ≠ 0'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv.lange = 2))), ['TV: genau ein langer Task'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.disc.lange = 1))), ['Disc: kein langer Task'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.disc.langeMax = 60))), ['Disc: kein langer Task'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.disc.reaktion = 100))), ['Disc reagiert sofort (< 100 ms)'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 120), (h.disc.reaktion = 20), (h.tv.maximum = 200), (h.tv.langeMax = 100), (h.tv.stabil = 120)))), ['TV träger als Disc (+100 ms)'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv.langeMax = 449))), ['größter langer Task gehört zur Reaktion'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.disc.stabil = 249))), ['Disc: stabil ≥ 250 ms'])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv.stabil = 719))), ['TV: stabil folgt der Rechenzeit'])

// Grenzen knapp darüber (erfüllt): 100 ms Abstand bei 119 gegen 20 ist verletzt, 121 gegen 20 erfüllt; stabil 250/800, langer Task 450.
assert.deepEqual(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 121), (h.tv.maximum = 200), (h.tv.langeMax = 100), (h.tv.stabil = 121)))), [])
assert.equal(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 120), (h.tv.maximum = 200), (h.tv.langeMax = 100), (h.tv.stabil = 121)))).length, 1)
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.disc.stabil = 250))), [])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv.stabil = 800))), [])
assert.deepEqual(filterHandyVerstoesse(mit((h) => (h.tv.langeMax = 450))), [])

// Genau auf der Grenze (erfüllt): Maximum = 1,2 × Median (1200 gegen 1000), stabil = 0,8 × Median (800 gegen 1000).
assert.deepEqual(filterHandyVerstoesse(mit((h) => ((h.tv.reaktion = 1000), (h.tv.maximum = 1200), (h.tv.langeMax = 800), (h.tv.stabil = 800)))), [])

// Desktop: +50 ms, Grenze 50 verletzt, 51 erfüllt.
assert.equal(filterDesktopVerstoesse({ status: 1, tv: { reaktion: 500 }, disc: { reaktion: 20 } }).length, 1)
assert.equal(filterDesktopVerstoesse({ status: 0, tv: { reaktion: 500 }, disc: null }).length, 1)
const desk = (tv, disc) => ({ status: 0, tv: { reaktion: tv }, disc: { reaktion: disc } })
assert.deepEqual(filterDesktopVerstoesse(desk(171, 120)), [])
assert.equal(filterDesktopVerstoesse(desk(170, 120)).length, 1)
assert.equal(filterDesktopVerstoesse({ status: 0, tv: null, disc: null }).length, 1)

// Drossel: Kettenwert 80 gegen 41 verletzt (Grenze 82), 82 gegen 41 erfüllt, 20× nicht langsamer als 1× verletzt.
assert.equal(drosselVerstoesse({ ohne: 41, mit: 80 }).length, 1)
assert.deepEqual(drosselVerstoesse({ ohne: 41, mit: 82 }), [])
assert.equal(drosselVerstoesse({ ohne: 41, mit: 41 }).length, 1)

// Einzelne Lastspitze: erster Versuch Kettenwert, zweiter gut -> gelungen nach 2 Versuchen, eine Pause.
const pausen = []
const schlafe = (ms) => pausen.push(ms)
let r = ersterGelungener((nr) => [kette, handyGut()][nr], (h) => filterHandyVerstoesse(h).length === 0, 3, 3000, schlafe)
assert.deepEqual([r.gelungen, r.alle.length, pausen], [true, 2, [3000]])
pausen.length = 0
r = ersterGelungener((nr) => [{ ohne: 41, mit: 80 }, { ohne: 40, mit: 300 }][nr], (p) => drosselVerstoesse(p).length === 0, 3, 3000, schlafe)
assert.deepEqual([r.gelungen, r.alle.length, pausen], [true, 2, [3000]])

// Echter Rückschritt (Drosselung wirkt nicht) in jedem Versuch: rot, drei Versuche, zwei Pausen.
pausen.length = 0
r = ersterGelungener(() => ({ ohne: 41, mit: 43 }), (p) => drosselVerstoesse(p).length === 0, 3, 3000, schlafe)
assert.deepEqual([r.gelungen, r.alle.length, pausen], [false, 3, [3000, 3000]])
assert.equal(drosselVerstoesse(r.ergebnis).length, 1)
// Dasselbe für das Maximum: in jedem Versuch unter dem 1,2-fachen -> rot.
pausen.length = 0
r = ersterGelungener(() => kette, (h) => filterHandyVerstoesse(h).length === 0, 3, 3000, schlafe)
assert.deepEqual([r.gelungen, pausen.length], [false, 2])

// Pause 1 ms zählt (Grenze > 0); ohne Angabe (Vorgabe) keine Pause.
pausen.length = 0
ersterGelungener(() => 1, () => false, 2, 1, schlafe)
assert.deepEqual(pausen, [1])
pausen.length = 0
ersterGelungener(() => 1, () => false, 3, undefined, schlafe)
assert.deepEqual(pausen, [])
// Echte Pause (Vorgabe-Schläfer): zwei Pausen zu 25 ms dauern mindestens 45 ms (nur Untergrenze, Last macht es nur länger).
const jetzt = () => performance.now() // laufzeit-echt: belegt, dass der Vorgabe-Schläfer wirklich wartet (nur Untergrenze)
const t0 = jetzt()
ersterGelungener(() => 1, () => false, 3, 25)
const gewartet = jetzt() - t0
assert.ok(gewartet >= 45, `echte Pause (${gewartet} ms)`)

// Pause 0 (Vorgabe) schläft nie; erster Versuch gut: keine Pause.
pausen.length = 0
ersterGelungener(() => 1, () => false, 3, 0, schlafe)
ersterGelungener(() => 1, () => true, 3, 3000, schlafe)
assert.deepEqual(pausen, [])

console.log('tempo-test-urteile.test: ok (Kettenwerte 1064/904 und 80/41, Teilbedingungen, Grenzen, Lastspitze besteht, Rückschritt rot, Pause)')
