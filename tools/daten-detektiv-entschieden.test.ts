/** Entschiedene Funde des Seiten-Detektivs (`ohneEntschiedene`, DD-35) und ihr Bestand in der Wochenwache. */
import assert from 'node:assert/strict'
import { bekanntBefunde, festzuschreiben, ohneEntschiedene, type Bekannt } from './daten-detektiv/wache.ts'
import type { Regel } from './daten-detektiv/regel.ts'

const regel = (id: string, schluessel: string[]): Regel => ({ id, name: id, folge: 'f', geprueft: 9, treffer: schluessel.map((k) => ({ schluessel: k, text: k })) })
const bis = (ablauf: string, grund = 'nicht belegt') => ({ grund, geprueft: '2026-12-01', ablauf })
const HEUTE = '2026-12-22'
const bekannt: Bekannt = {
  'DD-35': {
    900001: bis('2027-03-22'),
    900002: bis('2026-12-22'),
    900003: bis('2026-12-21'),
    900004: bis('2027-03-22', ' '),
    900005: bis('bald'),
  },
  'DD-33': { 900001: bis('2027-03-22') },
}
const alle = ['900001', '900002', '900003', '900004', '900005', '900006']
const [dd35, dd33] = ohneEntschiedene([regel('DD-35', alle), regel('DD-33', alle)], bekannt, HEUTE)

// Gültig bis einschließlich Ablauftag; abgelaufen, ohne Grund, ohne ISO-Datum oder ohne Eintrag bleibt der Fund.
assert.deepEqual(dd35!.treffer.map((t) => t.schluessel), ['900003', '900004', '900005', '900006'])
assert.equal(dd35!.entschieden, 2)
// Nur die freigegebenen Regeln lassen sich entscheiden.
assert.deepEqual([dd33!.treffer.length, dd33!.entschieden], [6, 0])

// Wochenwache: Die Einträge sind weder tot noch abgelaufen und überstehen das Festschreiben.
const nurSeiten: Bekannt = { 'DD-35': bekannt['DD-35']! }
assert.deepEqual(bekanntBefunde([regel('DD-02', [])], nurSeiten, HEUTE), [])
assert.deepEqual(festzuschreiben([regel('DD-02', [])], nurSeiten, null), nurSeiten)
// Gegenfall: Eine andere fremde Regel bleibt „tot“.
assert.deepEqual(bekanntBefunde([], { 'DD-33': { 900001: bis('2027-03-22') } }, HEUTE), [{ art: 'tot', id: 'DD-33', schluessel: '900001' }])

console.log('daten-detektiv-entschieden: ok')
