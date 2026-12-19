/**
 * Test für `tools/bau-vergleich-katalog.mjs`: Kennungen aus geänderten Handdateien, die der Bestand der Basis nicht führt,
 * stehen als „nicht mitgemessen (nur Katalog)“ in der Ausgabe; Kennungen im Bestand nicht. Je Rolle zwei Glieder.
 */
import assert from 'node:assert/strict'
import { geaenderteKennungen, katalogHinweise, katalogZeilen, kennungenAusDiff, nurKatalog } from './bau-vergleich-katalog.mjs'

const DIFF = [
  'diff --git a/data/ankuendigungen.yaml b/data/ankuendigungen.yaml',
  '--- a/data/ankuendigungen.yaml',
  '+++ b/data/ankuendigungen.yaml',
  '+++ b/data/anilistId: 888888',
  '@@ -43,0 +44,2 @@',
  '+  - { anilistId: 204747, titel: "Katalog A", platform: crunchyroll }',
  '+  - { anilistId: 195604, titel: "Bestand A", platform: crunchyroll }',
  '-  - { anilistId: 111111, titel: "gestrichen" }',
  '+  "titleId": 130003,',
  '+  "titleId": 204748,',
  '+  titel: "Kennung ohne Schlüssel 999999"',
].join('\n')

// Kennungen (aufsteigend, nur hinzugefügte Zeilen, Schlüssel anilistId und titleId)
assert.deepEqual(kennungenAusDiff(DIFF), [130003, 195604, 204747, 204748])
assert.deepEqual(kennungenAusDiff(''), [])
assert.deepEqual(kennungenAusDiff('+  anilistId: 5\n+  anilistId: 5'), [5])

// Bestand der Basis führt 130003 und 195604, nicht 204747 und 204748
assert.deepEqual(nurKatalog([130003, 195604, 204747, 204748], [130003, 195604, 7]), [204747, 204748])
assert.deepEqual(nurKatalog([130003, 195604], [130003, 195604]), [])

// Zeilen, wörtlich
assert.deepEqual(katalogZeilen([204747, 204748], false), [
  'nicht mitgemessen (nur Katalog): 204747 — nur Katalog, ohne --katalog nicht im Ersatz-Cache',
  'nicht mitgemessen (nur Katalog): 204748 — nur Katalog, ohne --katalog nicht im Ersatz-Cache',
])
assert.deepEqual(katalogZeilen([204747], true), [
  'nicht mitgemessen (nur Katalog): 204747 — nur Katalog, gemessen nur wenn anilist-katalog.json sie enthält',
])
assert.deepEqual(katalogZeilen([], false), [])
const viele = katalogZeilen(Array.from({ length: 23 }, (_, i) => 300000 + i), false)
assert.equal(viele.length, 21)
assert.equal(viele[20], 'nicht mitgemessen (nur Katalog): … und 3 weitere')

// Zusammenspiel mit einer Git-Funktion (Aufrufe wörtlich geprüft)
const aufrufe = []
const git = (...args) => {
  aufrufe.push(args.join(' '))
  if (args[0] === 'show') return JSON.stringify([{ id: 130003 }, { id: 195604 }])
  return DIFF
}
assert.deepEqual(geaenderteKennungen(git, 'B', 'K'), [130003, 195604, 204747, 204748])
assert.equal(aufrufe[0], '-c core.quotepath=off diff -U0 --no-renames B...K -- data :(exclude)data/cache')
assert.deepEqual(katalogHinweise(git, 'B', 'K', false), [
  'nicht mitgemessen (nur Katalog): 204747 — nur Katalog, ohne --katalog nicht im Ersatz-Cache',
  'nicht mitgemessen (nur Katalog): 204748 — nur Katalog, ohne --katalog nicht im Ersatz-Cache',
])
assert.equal(aufrufe.at(-1), 'show B:public/data/titles.json')
// Alle Kennungen im Bestand: keine Zeile
assert.deepEqual(katalogHinweise((...a) => (a[0] === 'show' ? JSON.stringify([{ id: 5 }, { id: 6 }]) : '+ anilistId: 5\n+ anilistId: 6'), 'B', 'K', false), [])
// Keine Kennung im Diff: titles.json wird nicht gelesen
const lesen = []
assert.deepEqual(katalogHinweise((...a) => (lesen.push(a[0]), '+ nichts'), 'B', 'K', false), [])
assert.deepEqual(lesen, ['-c'])

console.log('bau-vergleich-katalog.test: ok')
