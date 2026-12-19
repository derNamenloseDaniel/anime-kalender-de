/**
 * Test für `tools/bau-vergleich-katalog.mjs`: Kennungen aus geänderten Handdateien, die der Bestand der Basis nicht führt,
 * stehen als „nicht mitgemessen (nur Katalog)“ in der Ausgabe; Kennungen im Bestand nicht. Je Rolle zwei Glieder.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { geaenderteKennungen, katalogHinweise, katalogHinweiseAusgeben, katalogZeilen, kennungenAusDiff, nurKatalog } from './bau-vergleich-katalog.mjs'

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

// Fehler fangen: werfende Git-Attrappe (diff, show) und kaputtes JSON melden eine Zeile, werfen nie
const wirft = (was) => (...a) => {
  if (a.includes(was)) throw new Error(`git ${was} fehlgeschlagen\nzweite Zeile`)
  return a[0] === 'show' ? JSON.stringify([{ id: 1 }]) : '+ anilistId: 9'
}
assert.deepEqual(katalogHinweise(wirft('diff'), 'B', 'K', false), ['Katalog-Hinweis nicht prüfbar: git diff fehlgeschlagen'])
assert.deepEqual(katalogHinweise(wirft('show'), 'B', 'K', true), ['Katalog-Hinweis nicht prüfbar: git show fehlgeschlagen'])
const kaputt = katalogHinweise((...a) => (a[0] === 'show' ? '{kein json' : '+ anilistId: 9'), 'B', 'K', false)
assert.equal(kaputt.length, 1)
assert.match(kaputt[0], /^Katalog-Hinweis nicht prüfbar: .+JSON/)
assert.deepEqual(katalogHinweise(() => { throw 'Text statt Error' }, 'B', 'K', false), ['Katalog-Hinweis nicht prüfbar: Text statt Error'])

// Ausgabe zeilenweise über die übergebene Funktion
const gesammelt = []
katalogHinweiseAusgeben(git, 'B', 'K', true, (z) => gesammelt.push(z))
assert.deepEqual(gesammelt, katalogHinweise(git, 'B', 'K', true))
assert.equal(gesammelt.length, 2)
const nichts = []
katalogHinweiseAusgeben(wirft('diff'), 'B', 'K', false, (z) => nichts.push(z))
assert.deepEqual(nichts, ['Katalog-Hinweis nicht prüfbar: git diff fehlgeschlagen'])

// Aufrufseite: die Zeile aus bau-vergleich.mjs läuft wörtlich, mit Attrappen für git, Argumente und console
const quelle = readFileSync(new URL('./bau-vergleich.mjs', import.meta.url), 'utf8')
const aufrufZeilen = quelle.split('\n').filter((z) => z.includes('katalogHinweiseAusgeben(') && !z.startsWith('import '))
assert.equal(aufrufZeilen.length, 1, 'bau-vergleich.mjs ruft katalogHinweiseAusgeben genau einmal auf')
function ruftAuf(katalogCache, gitFn) {
  const aus = []
  const konsole = { log: (z) => aus.push(z) }
  new Function('katalogHinweiseAusgeben', 'git', 'basis', 'kandidat', 'KATALOG_CACHE', 'console', aufrufZeilen[0])(katalogHinweiseAusgeben, gitFn, 'BASIS', 'KAND', katalogCache, konsole)
  return aus
}
const protokoll = []
const gitProtokoll = (...a) => (protokoll.push(a.join(' ')), a[0] === 'show' ? JSON.stringify([{ id: 130003 }]) : '+ anilistId: 204747')
assert.deepEqual(ruftAuf('/pfad/anilist-katalog.json', gitProtokoll), [
  'nicht mitgemessen (nur Katalog): 204747 — nur Katalog, gemessen nur wenn anilist-katalog.json sie enthält',
])
assert.deepEqual(protokoll, ['-c core.quotepath=off diff -U0 --no-renames BASIS...KAND -- data :(exclude)data/cache', 'show BASIS:public/data/titles.json'])
assert.deepEqual(ruftAuf(null, gitProtokoll), ['nicht mitgemessen (nur Katalog): 204747 — nur Katalog, ohne --katalog nicht im Ersatz-Cache'])
assert.deepEqual(ruftAuf('', wirft('show')), ['Katalog-Hinweis nicht prüfbar: git show fehlgeschlagen'])

console.log('bau-vergleich-katalog.test: ok')
