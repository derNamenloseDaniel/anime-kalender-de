/** Test für tools/fahne-urteil.mjs (die Browser-Messung dazu: tools/ansicht-fahne.mjs, Mutanten in tools/mutationen/fahne-handy.json):einzeilig bis kurzHoehe + Rundung, darüber Umbruch, ungültige Messung rot. Aufruf: node tools/fahne-urteil.test.mjs */
import assert from 'node:assert/strict'
import { BREITEN, KARTEN, THEMEN, urteileKarte } from './ansicht-fahne.mjs'
import { MAX_ANTEIL, montagDerWoche, RUNDUNG, SCHRIFT_MAX, SCHRIFT_MIN, urteilFahne, urteilFahneMass, wocheAb } from './fahne-urteil.mjs'

assert.equal(RUNDUNG, 1)
assert.deepEqual(BREITEN, [360, 375], 'die Messung fährt beide Handybreiten')
assert.deepEqual(THEMEN, ['dark', 'light'], 'die Messung fährt beide Themen')
// Fixtures je Rolle mit zwei Gliedern (360 und 375 px; Werte aus PR 4436: 16,5 einzeilig, 31,5 umgebrochen).
for (const breite of [360, 375]) {
  assert.deepEqual(urteilFahne({ schriftDa: true, kurzHoehe: 16.5, langHoehe: 16.5, breite }), [], `${breite}: gleiche Höhe ist einzeilig`)
  assert.deepEqual(urteilFahne({ schriftDa: true, kurzHoehe: 16.5, langHoehe: 17.5, breite }), [], `${breite}: genau Rundung darüber ist noch einzeilig`)
  assert.deepEqual(urteilFahne({ schriftDa: true, kurzHoehe: 16.5, langHoehe: 17.6, breite }), [`${breite} px: Fahne bricht um (17.6 px statt 16.5 px)`], `${breite}: knapp darüber ist rot`)
  assert.deepEqual(urteilFahne({ schriftDa: true, kurzHoehe: 16.5, langHoehe: 31.5, breite }), [`${breite} px: Fahne bricht um (31.5 px statt 16.5 px)`], `${breite}: Umbruch ist rot`)
}
assert.equal(urteilFahne({ schriftDa: true, kurzHoehe: 0, langHoehe: 0, breite: 360 }).length, 1, 'Höhe 0 (Fahne nicht sichtbar) ist rot')
assert.equal(urteilFahne({ schriftDa: true, kurzHoehe: NaN, langHoehe: 16, breite: 360 }).length, 1, 'ungemessen ist rot')
for (const schriftDa of [false, undefined]) {
  assert.deepEqual(urteilFahne({ schriftDa, kurzHoehe: 16.5, langHoehe: 16.5, breite: 360 }), ['360 px: Referenzschrift Liberation Sans fehlt, Messung wäre schriftabhängig'], `Schrift ${schriftDa}: rot trotz passender Höhe`)
}
// Maß der Fahne (zwei Glieder je Rolle; Messwerte aus dem Lauf am 01.12.2026: 144 von 328 bzw. 343 px, 11 px; Mutanten 202 px bei 16 px).
assert.deepEqual([MAX_ANTEIL, SCHRIFT_MIN, SCHRIFT_MAX], [0.5, 11, 13])
for (const [breite, karte] of [[360, 328], [375, 343]]) {
  const gut = { breite, kartenBreite: karte, langBreite: 144, schriftPx: 11 }
  assert.deepEqual(urteilFahneMass(gut), [], `${breite}: kompakte Fahne ist in Ordnung`)
  assert.deepEqual(urteilFahneMass({ ...gut, langBreite: karte / 2 }), [], `${breite}: genau die halbe Karte ist erlaubt`)
  assert.equal(urteilFahneMass({ ...gut, langBreite: karte / 2 + 1 }).length, 1, `${breite}: knapp über der halben Karte ist rot`)
  assert.deepEqual(urteilFahneMass({ ...gut, langBreite: 202 }), [`${breite} px: Fahne zu breit (202 von ${karte} px Karte, höchstens 50 %)`])
  assert.equal(urteilFahneMass({ ...gut, schriftPx: 16 }).length, 1, `${breite}: Schrift 16 px ist rot`)
  assert.equal(urteilFahneMass({ ...gut, schriftPx: 13 }).length, 0, `${breite}: 13 px ist noch Marke`)
  assert.equal(urteilFahneMass({ ...gut, schriftPx: 13.5 }).length, 1, `${breite}: knapp über 13 px ist rot`)
  assert.equal(urteilFahneMass({ ...gut, schriftPx: 10 }).length, 1, `${breite}: 10 px unterschreitet die Mindestschrift`)
  assert.equal(urteilFahneMass({ ...gut, kartenBreite: 0 }).length, 1, `${breite}: Karte ungemessen ist rot`)
  assert.equal(urteilFahneMass({ ...gut, langBreite: NaN }).length, 1, `${breite}: Fahne ungemessen ist rot`)
}
// Urteil je Kartenart (06.12.2026): der Anteil gilt nur an der breiten Karte (328/343 px), an der schmalen (158/166 px) füllt die Marke die Spalte; Umbruch gilt an beiden.
assert.deepEqual(KARTEN, ['breit', 'schmal'], 'die Messung fährt beide Kartenarten')
const schmal = { schriftDa: true, breite: 360, kurzHoehe: 17.8, langHoehe: 17.8, kartenBreite: 158, langBreite: 144, schriftPx: 11 }
assert.deepEqual(urteileKarte('schmal', schmal), [], 'schmale Karte: 144 von 158 px ist in Ordnung (kein Anteil)')
assert.equal(urteileKarte('breit', schmal).length, 1, 'breite Karte: derselbe Anteil (91 %) wäre rot')
assert.deepEqual(urteileKarte('breit', { ...schmal, kartenBreite: 328 }), [], 'breite Karte: 144 von 328 px ist in Ordnung')
assert.equal(urteileKarte('schmal', { ...schmal, langHoehe: 31.5 }).length, 1, 'schmale Karte: Umbruch ist rot')
assert.equal(urteileKarte('breit', { ...schmal, kartenBreite: 328, langHoehe: 31.5 }).length, 1, 'breite Karte: Umbruch ist rot')
assert.equal(urteileKarte('schmal', { ...schmal, schriftPx: 16 }).length, 0, 'schmale Karte: Schrift prüft nur die breite (eine Maßregel, ein Ort)')
// Start der Wochensuche aus fester Uhr (Europe/Berlin; 23.11.2026 ist ein Montag, 01.01.2027 ein Freitag).
const um = (jahr, monat, tag, std, min) => Date.UTC(jahr, monat - 1, tag, std, min)
assert.equal(montagDerWoche(um(2026, 11, 23, 12, 0)), '2026-11-23', 'Montag selbst')
assert.equal(montagDerWoche(um(2026, 11, 25, 12, 0)), '2026-11-23', 'Wochenmitte')
assert.equal(montagDerWoche(um(2026, 11, 29, 12, 0)), '2026-11-23', 'Sonntag gehört zur Woche davor')
assert.equal(montagDerWoche(um(2026, 11, 30, 12, 0)), '2026-11-30', 'nächster Montag')
assert.equal(montagDerWoche(um(2027, 1, 1, 12, 0)), '2026-12-28', 'Jahreswechsel: Freitag 01.01.2027')
assert.equal(montagDerWoche(um(2026, 12, 31, 12, 0)), '2026-12-28', 'Jahreswechsel: Donnerstag 31.12.2026')
assert.equal(montagDerWoche(um(2026, 11, 29, 23, 30)), '2026-11-30', 'Sonntag 23:30 UTC ist in Berlin schon Montag')
assert.equal(montagDerWoche(um(2026, 11, 22, 23, 30)), '2026-11-23', 'Sonntag 23:30 UTC (Berlin Montag 00:30) liegt in der Woche ab 23.11., nicht 16.11.')
assert.equal(wocheAb('2026-12-28', 0), '2026-12-28')
assert.equal(wocheAb('2026-12-28', 1), '2027-01-04', 'eine Woche weiter über den Jahreswechsel')
assert.equal(wocheAb('2026-11-23', 16), '2027-03-15', 'sechzehn Wochen')
console.log('fahne-urteil.test: ok')
