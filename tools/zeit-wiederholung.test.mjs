/**
 * Test für tools/zeit-wiederholung.mjs: Rauschen (ein Ausreißer über der Grenze) besteht, echte Verlangsamung (+30 % in jedem Versuch) bleibt rot.
 * Soll: Grenze 100 ms, wahre Zeit 90 ms. Ausreißer-Folgen bestehen nach dem ersten guten Versuch und messen danach nicht weiter; +30 % (117 ms)
 * in allen Versuchen = nicht gelungen mit allen Versuchen im Ergebnis; knapp darunter/darüber je ein Fall (100 besteht, 101 nicht).
 */
import assert from 'node:assert/strict'
import { ersterGelungener, ersterGelungenerAsync, VERSUCHE } from './zeit-wiederholung.mjs'

const GRENZE = 100
const ok = (ms) => ms <= GRENZE
/** Messung aus fester Folge; zählt die Aufrufe. */
const folge = (werte) => {
  const f = { aufrufe: 0, messe: (nr) => (f.aufrufe++, werte[nr] ?? werte[werte.length - 1]) }
  return f
}

assert.equal(VERSUCHE, 3)

// Normalfall: erster Versuch gut, keine Wiederholung.
let f = folge([90])
let r = ersterGelungener(f.messe, ok)
assert.deepEqual([r.gelungen, r.ergebnis, f.aufrufe], [true, 90, 1])

// Rauschen: einmal 1,2 % über der Grenze (wie 1360/1344), dann gut -> besteht nach 2 Versuchen.
f = folge([101, 90])
r = ersterGelungener(f.messe, ok)
assert.deepEqual([r.gelungen, r.ergebnis, f.aufrufe, r.alle], [true, 90, 2, [101, 90]])

// Zweimal Ausreißer, dritter gut -> besteht, genau 3 Versuche.
f = folge([180, 150, 95])
r = ersterGelungener(f.messe, ok)
assert.deepEqual([r.gelungen, r.ergebnis, f.aufrufe], [true, 95, 3])

// Echte Verlangsamung +30 % (90 -> 117 ms) in jedem Versuch: rot, alle Versuche gemessen.
f = folge([117, 117, 117])
r = ersterGelungener(f.messe, ok)
assert.deepEqual([r.gelungen, f.aufrufe, r.alle], [false, 3, [117, 117, 117]])
assert.equal(r.ergebnis, 117)

// Auch +30 % mit Rauschen nach unten bleibt rot, solange kein Versuch die Grenze einhält.
f = folge([140, 117, 121])
r = ersterGelungener(f.messe, ok)
assert.deepEqual([r.gelungen, r.ergebnis, r.alle], [false, 121, [140, 117, 121]])

// Grenzen: genau 100 besteht, 101 in allen Versuchen nicht.
assert.equal(ersterGelungener(folge([100]).messe, ok).gelungen, true)
assert.equal(ersterGelungener(folge([101]).messe, ok).gelungen, false)

// Versuchszahl ist ein Parameter: bei 1 keine Wiederholung, bei 5 fünf Versuche.
f = folge([101, 90])
assert.equal(ersterGelungener(f.messe, ok, 1).gelungen, false)
assert.equal(f.aufrufe, 1)
f = folge([200, 200, 200, 200, 99])
r = ersterGelungener(f.messe, ok, 5)
assert.deepEqual([r.gelungen, f.aufrufe], [true, 5])

// Asynchrone Fassung: `fehler(ergebnis)` ist die Fehlerliste, leer = gelungen; messe darf ein Promise liefern.
const fehlerGrenze = (ms) => (ms <= GRENZE ? [] : [`${ms} ms über ${GRENZE}`])
const folgeAsync = (werte) => {
  const f = { aufrufe: 0, messe: async (nr) => (f.aufrufe++, werte[nr] ?? werte[werte.length - 1]) }
  return f
}

// Erfolg im 1. Versuch: keine Wiederholung.
let fa = folgeAsync([90])
let ra = await ersterGelungenerAsync(fa.messe, fehlerGrenze)
assert.deepEqual([ra.gelungen, ra.ergebnis, fa.aufrufe, ra.alle], [true, 90, 1, [90]])

// Erfolg im 2. Versuch (Rauschen 101, dann 90).
fa = folgeAsync([101, 90])
ra = await ersterGelungenerAsync(fa.messe, fehlerGrenze)
assert.deepEqual([ra.gelungen, ra.ergebnis, fa.aufrufe, ra.alle], [true, 90, 2, [101, 90]])

// Alle scheitern: nicht gelungen, letzter Versuch als Ergebnis, alle Versuche gemessen.
fa = folgeAsync([140, 117, 121])
ra = await ersterGelungenerAsync(fa.messe, fehlerGrenze)
assert.deepEqual([ra.gelungen, ra.ergebnis, fa.aufrufe, ra.alle], [false, 121, 3, [140, 117, 121]])

// Grenze: 100 besteht, 101 in allen Versuchen nicht; Versuchszahl ist ein Parameter.
assert.equal((await ersterGelungenerAsync(folgeAsync([100]).messe, fehlerGrenze)).gelungen, true)
assert.equal((await ersterGelungenerAsync(folgeAsync([101]).messe, fehlerGrenze)).gelungen, false)
fa = folgeAsync([101, 90])
assert.equal((await ersterGelungenerAsync(fa.messe, fehlerGrenze, 1)).gelungen, false)
assert.equal(fa.aufrufe, 1)

// Pause: nur nach einem Misserfolg, vor dem nächsten Versuch (n Versuche, höchstens n - 1 Pausen), nie vor dem ersten.
const pausenSync = []
const schlafeSync = (ms) => pausenSync.push(ms)
const pausenAsync = []
const schlafeAttrappe = async (ms) => { pausenAsync.push(ms) }
const reihenfolge = []
const messeProtokoll = (werte) => (nr) => (reihenfolge.push(`messe${nr}`), werte[nr])

// Erfolg im 1. Versuch: keine Pause.
ersterGelungener(folge([90]).messe, ok, 3, 500, schlafeSync)
await ersterGelungenerAsync(folgeAsync([90]).messe, fehlerGrenze, 3, 500, schlafeAttrappe)
assert.deepEqual([pausenSync, pausenAsync], [[], []])

// Erfolg im 2. Versuch: genau eine Pause.
ersterGelungener(folge([101, 90]).messe, ok, 3, 500, schlafeSync)
await ersterGelungenerAsync(folgeAsync([101, 90]).messe, fehlerGrenze, 3, 500, schlafeAttrappe)
assert.deepEqual([pausenSync, pausenAsync], [[500], [500]])

// Alle 3 scheitern: zwei Pausen (zwischen den Versuchen), keine nach dem letzten.
pausenSync.length = 0
pausenAsync.length = 0
ersterGelungener(folge([101]).messe, ok, 3, 500, schlafeSync)
await ersterGelungenerAsync(folgeAsync([101]).messe, fehlerGrenze, 3, 500, schlafeAttrappe)
assert.deepEqual([pausenSync, pausenAsync], [[500, 500], [500, 500]])

// Ohne pauseMs (Vorgabe 0) wird nie geschlafen.
pausenSync.length = 0
pausenAsync.length = 0
ersterGelungener(folge([101]).messe, ok, 3, 0, schlafeSync)
await ersterGelungenerAsync(folgeAsync([101]).messe, fehlerGrenze, 3, 0, schlafeAttrappe)
assert.deepEqual([pausenSync, pausenAsync], [[], []])

// Reihenfolge: Pause liegt zwischen den Messungen, die asynchrone Pause wird abgewartet, bevor weiter gemessen wird.
const ablaufAsync = []
await ersterGelungenerAsync(
  async (nr) => (ablaufAsync.push(`messe${nr}`), [101, 90][nr]),
  fehlerGrenze, 3, 500,
  async (ms) => { await Promise.resolve(); await Promise.resolve(); ablaufAsync.push(`pause${ms}`) },
)
assert.deepEqual(ablaufAsync, ['messe0', 'pause500', 'messe1'])
ersterGelungener(messeProtokoll([101, 90]), ok, 3, 500, (ms) => reihenfolge.push(`pause${ms}`))
assert.deepEqual(reihenfolge, ['messe0', 'pause500', 'messe1'])

console.log('zeit-wiederholung.test: ok (Normalfall, Rauschen 1x/2x, +30 % rot, Grenze 100/101, Versuchszahl, asynchrone Fassung, Pausen)')
