/** Zusicherungen für `pipeline/lib/vorfall-zaehler.ts`: Zählung je Tag, Art und Anbieter, keine doppelte Zählung, Verfall nach 14 Tagen. */
import assert from 'node:assert/strict'
import { zaehleVorfaelle } from './lib/vorfall-zaehler.ts'

const HEUTE = '2026-12-24'
const v = (id: number, tag: string, art = 'ohne_tonspur', plattform = 'primevideo') => ({ id, art, plattform, gemeldet_am: `${tag}T23:58:00Z` })

const erster = zaehleVorfaelle(null, [v(5, '2026-12-23'), v(7, '2026-12-23'), v(6, HEUTE), v(4, HEUTE, 'stoerung', 'netflix'), v(3, HEUTE, 'ohne_tonspur', 'netflix')], HEUTE)
assert.deepEqual(erster, {
  letzteId: 7,
  tage: { '2026-12-23': { 'ohne_tonspur|primevideo': 2 }, [HEUTE]: { 'ohne_tonspur|primevideo': 1, 'stoerung|netflix': 1, 'ohne_tonspur|netflix': 1 } },
})

/* Schon gezählte Kennungen (Löschen im Worker gescheitert) zählen nicht noch einmal, neue am selben Tag kommen dazu. */
const zweiter = zaehleVorfaelle(erster, [v(6, HEUTE), v(7, '2026-12-23'), v(8, HEUTE)], HEUTE)
assert.equal(zweiter.letzteId, 8)
assert.equal(zweiter.tage[HEUTE]!['ohne_tonspur|primevideo'], 2)
assert.equal(zweiter.tage['2026-12-23']!['ohne_tonspur|primevideo'], 2)
assert.equal(erster.tage[HEUTE]!['ohne_tonspur|primevideo'], 1, 'der alte Stand bleibt unverändert')

/* Grenze: 14 Tage alt bleibt, 15 Tage alt fällt, im Bestand wie im Abruf. */
const grenze = zaehleVorfaelle({ letzteId: 1, tage: { '2026-12-09': { 'a|b': 1 }, '2026-12-10': { 'a|b': 1 } } }, [v(2, '2026-12-09'), v(3, '2026-12-10')], HEUTE)
assert.deepEqual(grenze.tage, { '2026-12-10': { 'a|b': 1, 'ohne_tonspur|primevideo': 1 } })

/* Ein Abruf mit lauter alten Kennungen senkt die Marke nicht. */
assert.equal(zaehleVorfaelle(zweiter, [v(2, HEUTE)], HEUTE).letzteId, 8)

console.log('check-vorfall-zaehler: ok')
