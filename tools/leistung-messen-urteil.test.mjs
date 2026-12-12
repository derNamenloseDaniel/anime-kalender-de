/**
 * Test für tools/leistung-messen-urteil.mjs (Gelingen-Prädikat der Wiederholung in tools/leistung-messen.test.mjs, Lehre N-251).
 * Kulisse: gelesene Läufe in der Form, die leistung-messen.test.mjs aus den Zeilen von tools/leistung-messen.mjs bildet
 * („Desktop: erster Termin nach … ms, LCP … ms, DCL … ms, lange Tasks N (Summe S ms, max M ms)“), Treffer desselben Zeilenmusters.
 * Soll: [Lauf ohne lange Tasks, guter Lauf] → gelungen im 2. Versuch; [ohne, ohne, ohne] → nicht gelungen (3 Versuche, letzter im Ergebnis);
 * [Verhältnis falsch, guter Lauf] → wiederholt; je Teilbedingung (Anzahl ≥ 1, größter ≥ 25 ms, Summe ≥ größter) ein Fall, in dem nur sie entscheidet.
 */
import assert from 'node:assert/strict'
import { ersterGelungener } from './zeit-wiederholung.mjs'
import { laufGelungen, langeTasksOk, verhaeltnisOk, MIN_TASK_MS } from './leistung-messen-urteil.mjs'

const muster = /^(Desktop|Handy 4x CPU): erster Termin nach (\d+) ms, LCP (\d+) ms, DCL (\d+) ms, lange Tasks (\d+) \(Summe (\d+) ms, max (\d+) ms\)$/
const zeile = (name, anzahl, summe, max) => muster.exec(`${name}: erster Termin nach 320 ms, LCP 120 ms, DCL 40 ms, lange Tasks ${anzahl} (Summe ${summe} ms, max ${max} ms)`)
/** Gelesener Lauf: desktop = [Anzahl, Summe, max], handy ebenso. */
const lauf = (d, h, code = 0) => ({ r: { code }, desktop: zeile('Desktop', ...d), handy: zeile('Handy 4x CPU', ...h) })
const GUT = lauf([1, 60, 60], [1, 240, 240])
const OHNE = lauf([0, 0, 0], [0, 0, 0])
/** Messung aus fester Folge; zählt die Aufrufe. */
const folge = (werte) => {
  const f = { aufrufe: 0, messe: (nr) => (f.aufrufe++, werte[nr] ?? werte[werte.length - 1]) }
  return f
}

assert.equal(MIN_TASK_MS, 25)
assert.ok(zeile('Desktop', 1, 60, 60) && zeile('Handy 4x CPU', 0, 0, 0), 'Kulisse passt zum Zeilenmuster')

// Normalfall: erster Lauf gut, keine Wiederholung.
let f = folge([GUT])
let r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 1])

// Ein Lauf ohne Trace-Ereignisse (0 Tasks, Verhältnis 0 > 0 falsch) wird wiederholt; der gute zweite gilt.
f = folge([OHNE, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe, r.alle.length], [true, true, 2, 2])

// Verhältnis passt, aber Desktop ohne Tasks (Handy 240 > 2 × 0): nur die Task-Bedingung entscheidet -> wiederholt.
const NUR_DESKTOP_LEER = lauf([0, 0, 0], [1, 240, 240])
assert.equal(verhaeltnisOk(NUR_DESKTOP_LEER), true)
f = folge([NUR_DESKTOP_LEER, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])

// In allen Versuchen ohne Tasks (echte Panne): rot, drei Versuche, letzter im Ergebnis.
f = folge([OHNE, OHNE, OHNE])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, f.aufrufe, r.alle.length], [false, 3, 3])
assert.equal(r.ergebnis, r.alle[2])

// Verhältnis falsch bei guten Tasks (Handy nur 1,5-fach) -> wiederholt; guter zweiter Lauf gilt.
const LANGSAM_VERHAELTNIS = lauf([1, 60, 60], [1, 90, 90])
assert.equal(langeTasksOk(LANGSAM_VERHAELTNIS.desktop) && langeTasksOk(LANGSAM_VERHAELTNIS.handy), true)
f = folge([LANGSAM_VERHAELTNIS, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])
// … und in allen Versuchen falsch bleibt es rot.
assert.equal(ersterGelungener(folge([LANGSAM_VERHAELTNIS]).messe, laufGelungen).gelungen, false)

// Verhältnis: genau doppelt reicht nicht (Summe 120 gegen 60), eins mehr genügt.
assert.equal(verhaeltnisOk(lauf([1, 60, 60], [1, 120, 120])), false)
assert.equal(verhaeltnisOk(lauf([1, 60, 60], [1, 121, 121])), true)
// Exit-Code ≠ 0 oder fehlende Zeile: kein Gelingen.
assert.equal(laufGelungen(lauf([1, 60, 60], [1, 240, 240], 1)), false)
assert.equal(laufGelungen({ r: { code: 0 }, desktop: null, handy: zeile('Handy 4x CPU', 1, 240, 240) }), false)
assert.equal(laufGelungen({ r: { code: 0 }, desktop: zeile('Desktop', 1, 60, 60), handy: null }), false)

// Teilbedingungen der Tasks, je eine allein entscheidend (Verhältnis jeweils erfüllt).
assert.equal(langeTasksOk(zeile('Desktop', 1, 25, 25)), true, 'genau 25 ms zählt')
assert.equal(langeTasksOk(zeile('Desktop', 1, 24, 24)), false, '24 ms zu kurz (nur Grenze ≥ 25 entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 0, 60, 60)), false, 'Anzahl 0 (nur Anzahl ≥ 1 entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 2, 59, 60)), false, 'Summe unter dem größten (nur summe ≥ max entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 2, 60, 60)), true)
assert.equal(langeTasksOk(null), false)
// Nur die Handy-Zeile fehlerhaft (Desktop gut, Verhältnis 61 > 60 erfüllt): größter Handy-Task 24 ms -> nicht gelungen.
assert.equal(verhaeltnisOk(lauf([1, 30, 30], [2, 61, 24])), true)
assert.equal(laufGelungen(lauf([1, 30, 30], [2, 61, 24])), false)
assert.equal(laufGelungen(lauf([1, 60, 60], [1, 240, 240])), true)
console.log('leistung-messen-urteil.test: ok')
