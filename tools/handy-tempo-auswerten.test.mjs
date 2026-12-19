/**
 * Test für tools/handy-tempo-auswerten.mjs (reine Logik, kein Browser): Argumente lesen, Spanne, Zusammenfassung, Ausgabezeilen und JSON,
 * jeweils gegen Soll-Literale (mindestens zwei Fälle je Rolle).
 */
import assert from 'node:assert/strict'
import { argsLesen, kopfZeile, spanne, zusammenfassen, aktionsZeile, jsonAusgabe } from './handy-tempo-auswerten.mjs'

// Argumente: Vorgaben und gesetzte Werte
assert.deepEqual(argsLesen([]), { dist: undefined, n: 5, drossel: 4, speicher: undefined, json: false })
assert.deepEqual(argsLesen(['--dist', 'dist', '--n', '3', '--drossel', '2']), { dist: 'dist', n: 3, drossel: 2, speicher: undefined, json: false })
assert.deepEqual(argsLesen(['--n', '1']), { dist: undefined, n: 1, drossel: 4, speicher: undefined, json: false })
assert.deepEqual(argsLesen(['--drossel', '6', '--dist', 'build']), { dist: 'build', n: 5, drossel: 6, speicher: undefined, json: false })
// Speicher und JSON
assert.deepEqual(argsLesen(['--speicher', 'a.json', '--json']), { dist: undefined, n: 5, drossel: 4, speicher: 'a.json', json: true })
assert.deepEqual(argsLesen(['--json', '--dist', 'd', '--speicher', 'tools/b.json']), { dist: 'd', n: 5, drossel: 4, speicher: 'tools/b.json', json: true })
// Speicher ohne Datei: Fehler (am Ende, vor einem weiteren Schalter)
assert.equal(argsLesen(['--speicher']).fehler, '--speicher braucht eine Datei (<datei.json>)')
assert.equal(argsLesen(['--speicher', '--json']).fehler, '--speicher braucht eine Datei (<datei.json>)')
assert.equal(argsLesen(['--speicher', 'a.json']).fehler, undefined)

// Kopfzeile: ohne und mit Speicher-Vorlage
assert.equal(kopfZeile('dist', 4, 5), 'dist · Pixel 7 · 4× CPU · 5 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')
assert.equal(kopfZeile('https://anime-kalender.de/', 2, 1), 'https://anime-kalender.de/ · Pixel 7 · 2× CPU · 1 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')
assert.equal(kopfZeile('dist', 4, 5, 'wk.json'), 'dist · Pixel 7 · 4× CPU · Speicher wk.json · 5 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')
assert.equal(kopfZeile('d', 1, 3, 'x.json'), 'd · Pixel 7 · 1× CPU · Speicher x.json · 3 Wiederholungen · Median (Streuung min–max der Stabil-Zeit)')

// Spanne: Median = mittlerer Wert der sortierten Liste, Einzelwerte bleiben in Messreihenfolge
assert.deepEqual(spanne([352, 152, 304]), { median: 304, min: 152, max: 352, werte: [352, 152, 304] })
assert.deepEqual(spanne([7]), { median: 7, min: 7, max: 7, werte: [7] })
assert.deepEqual(spanne([40, 10, 30, 20]), { median: 30, min: 10, max: 40, werte: [40, 10, 30, 20] })

// Zusammenfassung: jede Größe mit eigener Spanne
const r = (reaktion, stabil, lange, langeSumme, langeMax, knoten) => ({ reaktion, stabil, lange, langeSumme, langeMax, knoten })
const panel = [r(152, 700, 1, 150, 150, 900), r(352, 800, 1, 300, 300, 900), r(304, 750, 2, 400, 352, 901)]
assert.deepEqual(zusammenfassen(panel), {
  reaktion: { median: 304, min: 152, max: 352, werte: [152, 352, 304] },
  stabil: { median: 750, min: 700, max: 800, werte: [700, 800, 750] },
  lange: { median: 1, min: 1, max: 2, werte: [1, 1, 2] },
  langeSumme: { median: 300, min: 150, max: 400, werte: [150, 300, 400] },
  langeMax: { median: 300, min: 150, max: 352, werte: [150, 300, 352] },
  knoten: { median: 900, min: 900, max: 901, werte: [900, 900, 901] },
})
assert.deepEqual(zusammenfassen([r(16, 40, 0, 0, 0, 800), r(24, 60, 0, 0, 0, 800)]).reaktion, { median: 24, min: 16, max: 24, werte: [16, 24] })

// Zeile je Aktion: Spanne für Reaktion, Stabil-Zeit und größten Task
assert.equal(aktionsZeile('Panel auf', panel), 'Panel auf      Reaktion  304 ms (152–352) · stabil   750 ms (700–800) · lange Tasks 1 (Σ 300, max 300 ms (150–352)) · Knoten 900')
assert.equal(
  aktionsZeile('Filter zu', [r(16, 40, 0, 0, 0, 800), r(24, 60, 0, 0, 0, 800)]),
  'Filter zu      Reaktion   24 ms (16–24) · stabil    60 ms (40–60) · lange Tasks 0 (Σ 0, max 0 ms (0–0)) · Knoten 800',
)

// JSON: Kopfangaben plus je Aktion die Zusammenfassung, in Reihenfolge der Map
const proAktion = new Map([['Panel auf', panel], ['Panel zu', [r(8, 50, 0, 0, 0, 726)]]])
const j = jsonAusgabe({ ziel: 'dist', drossel: 4, wiederholungen: 3, speicher: null }, proAktion)
assert.deepEqual(Object.keys(j), ['ziel', 'drossel', 'wiederholungen', 'speicher', 'aktionen'])
assert.deepEqual(j.aktionen.map((a) => a.name), ['Panel auf', 'Panel zu'])
assert.deepEqual(j.aktionen[0].reaktion, { median: 304, min: 152, max: 352, werte: [152, 352, 304] })
assert.deepEqual(j.aktionen[1].reaktion, { median: 8, min: 8, max: 8, werte: [8] })
assert.deepEqual(jsonAusgabe({ ziel: 'x' }, new Map()), { ziel: 'x', aktionen: [] })
console.log('handy-tempo-auswerten.test: ok')
