/** Test für tools/pr-vorpruefung-last.mjs: welche Last-Wächter der Diff auslöst und mit welchen Dateien. */
import assert from 'node:assert/strict'
import { lastLaeufe, lastRot } from './pr-vorpruefung-last.mjs'

const namen = (d) => lastLaeufe(d).map((l) => l.skript.replace('tools/', ''))
assert.deepEqual(namen(['README.md', 'tools/foo.mjs']), [], 'nichts im Umfang: kein Lauf')
assert.deepEqual(namen(['shared/titles.ts']), ['regex-last.mjs'], 'shared: nur Regex (Takt prüft shared nicht)')
assert.deepEqual(namen(['extension/amazon.js']), ['regex-last.mjs', 'takt-wache.mjs'])
assert.deepEqual(namen(['web/src/lib/x.ts', 'shared/titles.test.ts']), ['regex-last.mjs', 'takt-wache.mjs'], 'Tests fallen heraus, web/src zählt für beide')
assert.deepEqual(lastLaeufe(['shared/titles.ts'])[0].dateien, ['shared/titles.ts'])
// Ändert der Diff einen Wächter oder seine Liste, läuft der Gesamtlauf (leere Dateiliste).
const voll = lastLaeufe(['tools/takt-wache-bekannt.json'])
assert.equal(voll.length, 2)
assert.ok(voll.every((l) => l.dateien.length === 0))
// Befunde der Läufe werden gesammelt.
assert.deepEqual(lastRot(['extension/a.js'], (s) => [`rot ${s}`]), ['rot tools/regex-last.mjs', 'rot tools/takt-wache.mjs'])
console.log('pr-vorpruefung-last.test: ok')
