/**
 * Test für tools/ansicht-saison-chip.mjs (Saison-Karte mit Anbieter-Chips „Deutsch laut Anbieter“): getestet wird die Meldung des Ergebnisses
 * (`meldeSaisonChip`: Kopfzeile, eine Zeile je Thema, eine je Fehler, Rückgabe „rot“). Die Messung selbst (`pruefeSaisonChip`) braucht einen Browser und
 * die gebaute App: sie läuft in `ansicht-bild.mjs --handy` und im Aufruf allein, hier nicht. Die Regeln dahinter testet saison-chip-urteil.test.mjs.
 * Das Modul darf beim Import nichts starten (Hauptteil nur bei direktem Aufruf).
 */
import assert from 'node:assert/strict'
import { meldeSaisonChip } from './ansicht-saison-chip.mjs'

/** Fängt `console.log` ab und liefert die Ausgabe und den Rückgabewert. */
function melde(ergebnisse) {
  const zeilen = []
  const alt = console.log
  console.log = (...a) => zeilen.push(a.join(' '))
  try {
    return { rot: meldeSaisonChip(ergebnisse), aus: zeilen.join('\n') }
  } finally {
    console.log = alt
  }
}

const gruen = melde([
  { thema: 'dunkel', karten: 40, fehler: [] },
  { thema: 'hell', karten: 38, fehler: [] },
])
assert.equal(gruen.rot, false)
assert.equal(
  gruen.aus,
  '\nSaison-Karte mit Anbieter-Chips „laut Anbieter“ (360 px, beide Themen): ok\n  dunkel: 40 Karten\n  hell: 38 Karten',
  'grün: Kopfzeile mit „ok“, eine Zeile je Thema, keine Fehlerzeile',
)

const rot = melde([
  { thema: 'dunkel', karten: 40, fehler: [] },
  { thema: 'hell', karten: 38, fehler: ['Karte 30 px hoch', 'Seite scrollt seitlich'] },
])
assert.equal(rot.rot, true, 'ein Fehler in einem Thema genügt')
assert.equal(
  rot.aus,
  '\nSaison-Karte mit Anbieter-Chips „laut Anbieter“ (360 px, beide Themen): \n  dunkel: 40 Karten\n  hell: 38 Karten\n  ✕ hell: Karte 30 px hoch\n  ✕ hell: Seite scrollt seitlich',
  'rot: Kopfzeile ohne „ok“, jeder Fehler mit Thema',
)

const erstes = melde([
  { thema: 'dunkel', karten: 1, fehler: ['x'] },
  { thema: 'hell', karten: 2, fehler: [] },
])
assert.equal(erstes.rot, true, 'auch wenn nur das erste Thema rot ist')
assert.equal(melde([]).rot, false, 'ohne Ergebnisse nichts rot')
console.log('ansicht-saison-chip.test: ok')
