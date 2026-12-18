/**
 * Test für tools/pruef-dauern.mjs (17.12.2026): Werte aus CI-Logs (tests-alle-Zeilen, check:logic als JSON-Zeile oder Spitzenreiter), Median, Schwelle, Reihenfolge,
 * die JSON-Zeile von check-logic-alle und ihr Rückweg in die Tabelle.
 * Aufruf: node tools/pruef-dauern.test.mjs
 */
import assert from 'node:assert/strict'
import { AB, dauernZeile, tabelle, testName, werteAusLog } from './pruef-dauern.mjs'

const Z = '2026-12-16T18:53:25.5070000Z '
const log1 = [
  `${Z}[tests-alle] tools/uhr-in-tests.test.mjs (118.6 s)`,
  `${Z}uhr-in-tests: ok`,
  `${Z}[tests-alle] tools/../.claude/hooks/agenten-grenze-test.mjs (1.6 s)`,
  `${Z}[tests-alle] tools/kurz.test.mjs (0.4 s)`,
  `${Z}check:logic Dauer:    35.7 s  tools/uhr-in-tests.mjs`,
  `${Z}check:logic Dauer:   841.9 s  Summe aller 563 Prüfungen`,
].join('\n')
const log2 = [
  `${Z}[tests-alle] tools/uhr-in-tests.test.mjs (93.6 s)`,
  `${Z}[tests-alle] tools/uhr-in-tests.test.mjs (147.0 s)`,
  `${Z}check:logic Dauer:    99.0 s  tools/uhr-in-tests.mjs`,
  `${Z}${dauernZeile('check:logic', ['pipeline/a.ts', 'pipeline/b.ts', 'pipeline/c.ts'], [12.34, 0.2, undefined])}`,
].join('\n')

assert.equal(testName('tools/x.test.mjs'), 'x.test.mjs')
assert.equal(testName('tools/../.claude/hooks/y-test.mjs'), '../.claude/hooks/y-test.mjs', 'Hook-Test wie findeTests ihn nennt')

const w1 = werteAusLog(log1)
assert.deepEqual(w1.tests['uhr-in-tests.test.mjs'], [118.6])
assert.deepEqual(w1.tests['../.claude/hooks/agenten-grenze-test.mjs'], [1.6])
assert.deepEqual(w1.logik, { 'tools/uhr-in-tests.mjs': [35.7] }, 'ohne JSON-Zeile die Spitzenreiter, die Summenzeile zählt nicht')

const w2 = werteAusLog(log2)
assert.deepEqual(w2.logik, { 'pipeline/a.ts': [12.3], 'pipeline/b.ts': [0.2] }, 'mit JSON-Zeile nur sie (gerundet, ungelaufene fehlen), Spitzenreiter-Zeilen nicht doppelt')

const beide = werteAusLog(log2, werteAusLog(log1))
assert.deepEqual(beide.tests['uhr-in-tests.test.mjs'], [118.6, 93.6, 147.0], 'Logs werden zusammengeführt')
const t = tabelle(beide)
assert.equal(t.tests['uhr-in-tests.test.mjs'], 118.6, 'Median von drei Werten')
assert.equal(tabelle({ tests: { x: [2, 4] }, logik: {} }).tests.x, 3, 'Median von zwei Werten: Mittel')
assert.ok(!('kurz.test.mjs' in t.tests) && !('pipeline/b.ts' in t.logik), `unter ${AB} s nicht in der Tabelle`)
assert.deepEqual(Object.keys(t.tests), ['uhr-in-tests.test.mjs', '../.claude/hooks/agenten-grenze-test.mjs'], 'längste zuerst')
assert.deepEqual(t.logik, { 'tools/uhr-in-tests.mjs': 35.7, 'pipeline/a.ts': 12.3 })

assert.deepEqual(werteAusLog(`${Z}check:logic Dauern: {kaputt`).logik, {}, 'kaputte JSON-Zeile zählt nicht')
console.log('pruef-dauern.test: ok (Testzeilen, Logik als JSON und Spitzenreiter, Median, Schwelle, Reihenfolge)')
