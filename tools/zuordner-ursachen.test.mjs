/** Prüfbereich des Zuordners: gleiche Ursache, eine Zeile; die größte zuerst; Versuche nur mit Beleg. Aufruf: `node tools/zuordner-ursachen.test.mjs` */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LIEGEN, OHNE_GRUND, VERSUCHE, pruefeVersuche, text, ursacheVon, ursachen } from './zuordner-ursachen.mjs'

/* Gleiche Ursache trotz anderer Seite, Zahl, Namen. */
for (const [a, b] of [
  ['Seite B0F3SHHVC2 als Verweis an den Titel von Staffel 2 eintragen', 'Seite https://www.netflix.com/title/70155567 als Verweis an den Titel von Staffel 14 eintragen'],
  ['Seite B0CVFNLP9D gehört schon einem anderen Titel: Zuordnung klären', 'Seite https://www.amazon.de/gp/video/detail/B0B6GW6Z8P gehört schon einem anderen Titel: Zuordnung klären'],
  ['gleiche gti wie Titel 15451, aber der Name „High School DxD“ meint einen anderen', 'gleiche gti wie Titel 9, aber der Name „Haganai (I, II)“ meint einen anderen'],
  ['2 Titel teilen diese Ausgabe: 104276, 21459', '3 Titel teilen diese Ausgabe: 1, 2, 3'],
  ['nicht zugeordnet: Fairy Tail', 'nicht zugeordnet: PAW Patrol'],
]) assert.equal(ursacheVon(a), ursacheVon(b), a)
assert.equal(ursacheVon('nicht zugeordnet: Fairy Tail'), OHNE_GRUND)
assert.notEqual(ursacheVon('Nicht zugeordnet: gleiche gti wie Titel 9, aber nicht im Bestand'), OHNE_GRUND, 'mit Grund bleibt der Grund')
assert.equal(ursacheVon('Seite 0GEQIUR40JGTFZ8B5WJFGVRTIC gehört  VERWECHSLUNG'), 'Seite X gehört VERWECHSLUNG', 'ein Wort in Großbuchstaben ist keine Kennung')

/* Größte zuerst nach Meldungen, nicht nach Fällen; Beispiele der Größe nach. */
const LIEGT = {
  'Staffel 1 prüfen': [1],
  'Staffel 2 prüfen': [2, 3],
  'Staffel 3 prüfen': [4],
  'Folgenzählung klären': [5, 6, 7, 8, 9],
  'Ausgabe klären': [10, 11, 12, 13],
}
const VERMERKE = [
  { ursache: 'Staffel N prüfen', am: '2027-01-01', ergebnis: 'regel', notiz: 'alt' },
  { ursache: 'Staffel N prüfen', am: '2027-01-02', ergebnis: 'nicht-automatisch', notiz: 'zwei Fassungen ohne Unterschied' },
  { ursache: 'Ausgabe klären', am: '2027-01-03', ergebnis: 'regel', notiz: 'PR 1' },
]
const liste = ursachen(LIEGT, VERMERKE)
assert.deepEqual(liste.map((u) => [u.ursache, u.meldungen, u.faelle]), [['Folgenzählung klären', 5, 1], ['Ausgabe klären', 4, 1], ['Staffel N prüfen', 4, 3]])
assert.deepEqual(liste[2].beispiele.map((b) => b.grund), ['Staffel 2 prüfen', 'Staffel 1 prüfen'])
assert.equal(liste[2].versuch, VERMERKE[1], 'der jüngste Versuch gilt')
assert.equal(liste[0].versuch, null)
const ausgabe = text(liste)
assert.match(ausgabe, /^13 Meldungen ohne Zuordnung, 3 Ursachen\n1\. Folgenzählung klären\n {3}5 Meldungen, 1 Fälle · noch nicht angefasst: Regel verbessern\n/)
assert.match(ausgabe, /\(Meldung 5, 6, 7 …\)/)
assert.match(ausgabe, /Regel verbessert am 2027-01-03, der Rest braucht die nächste: PR 1/)
assert.match(ausgabe, /geht nicht automatisch \(2027-01-02\), von Hand eintragen: zwei Fassungen/)
assert.match(ausgabe, /Staffel 1 prüfen \(Meldung 1\)$/)

/* Ein Vermerk ohne Begründung oder mit erfundenem Ergebnis ist ein Fehler. */
assert.deepEqual(pruefeVersuche(VERMERKE), [])
assert.deepEqual(pruefeVersuche([{ ...VERMERKE[0], notiz: '' }, { ...VERMERKE[0], ergebnis: 'hand' }, null]), [
  'Eintrag 1: notiz fehlt',
  'Eintrag 2: ergebnis „hand“ ist weder regel noch nicht-automatisch',
  'Eintrag 3: ursache, am, ergebnis, notiz fehlt',
])

/* Der Aufruf selbst, in einem Wegwerf-Ordner. */
const wurzel = mkdtempSync(join(tmpdir(), 'zuordner-ursachen-'))
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'zuordner-ursachen.mjs')
const lauf = (...argv) => spawnSync(process.execPath, [werkzeug, ...argv], { encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...process.env, AK_ROOT: wurzel } })
try {
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, LIEGEN), JSON.stringify({ liegt: LIEGT, verworfen: [] }))
  assert.equal(JSON.parse(lauf('--json').stdout).length, 3, 'ohne Vermerkdatei')
  writeFileSync(join(wurzel, VERSUCHE), '# nur ein Kommentar\n')
  assert.match(lauf().stdout, /^13 Meldungen ohne Zuordnung, 3 Ursachen/)
  writeFileSync(join(wurzel, VERSUCHE), '- ursache: Folgenzählung klären\n')
  const rot = lauf()
  assert.equal(rot.status, 1)
  assert.match(rot.stderr, /Eintrag 1: am, ergebnis, notiz fehlt/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('Prüfbereich des Zuordners: nach Ursache, größte zuerst, Versuche nur mit Beleg.')
