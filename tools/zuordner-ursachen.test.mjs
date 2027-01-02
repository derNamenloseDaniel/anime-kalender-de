/** Prüfbereich des Zuordners: gleiche Ursache, eine Zeile; die nützlichste zuerst; Versuche nur mit Beleg. Aufruf: `node tools/zuordner-ursachen.test.mjs` */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LIEGEN, LISTE, OHNE_GRUND, RELEASES, TITEL, VERSUCHE, listenZeilen, pruefeVersuche, text, ursacheVon, ursachen, urteile, wegeUrteil } from './zuordner-ursachen.mjs'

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

/* Ohne Nutzen entscheidet die Zahl der Meldungen, nicht nach Fällen; Beispiele der Größe nach. */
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
assert.match(ausgabe, /^13 Meldungen ohne Zuordnung, 3 Ursachen\nNutzen 0 · ohne Nutzen 0 · Titel nicht bestimmbar 13\n1\. Folgenzählung klären\n {3}Nutzen 0 · ohne Nutzen 0 · Titel nicht bestimmbar 5\n {3}5 Meldungen, 1 Fälle · noch nicht angefasst: Regel verbessern\n/)
assert.match(ausgabe, /\(Meldung 5, 6, 7 …\)/)
assert.match(ausgabe, /Regel verbessert am 2027-01-03, der Rest braucht die nächste: PR 1/)
assert.match(ausgabe, /geht nicht automatisch \(2027-01-02\), von Hand eintragen: zwei Fassungen/)
assert.match(ausgabe, /Staffel 1 prüfen \(Meldung 1\)$/)

/* Zwei Ursachen: die kleinere mit Nutzen steht oben. Unbestimmt zählt weder als Nutzen noch als „ohne“. */
const NUTZEN = ursachen({ 'Ausgabe klären': [1, 2, 3, 4, 5], 'Folgenzählung klären': [6, 7] }, [], new Map([[1, false], [2, false], [3, false], [4, null], [6, true], [7, false]]))
assert.deepEqual(NUTZEN.map((u) => [u.ursache, u.nutzen, u.ohneNutzen, u.unbestimmt]), [['Folgenzählung klären', 1, 1, 0], ['Ausgabe klären', 0, 3, 2]])
assert.match(text(NUTZEN), /\nNutzen 1 · ohne Nutzen 4 · Titel nicht bestimmbar 2\n1\. Folgenzählung klären\n/)

/* Nutzen: kein Weg beim Anbieter oder „Sprache offen“; ein Ja, ein JustWatch-Stand und „nur Untertitel“ sind geklärt, `dub: false` allein zeigt die Seite als offen. */
const weg = (platform, dazu = {}) => ({ platform, url: 'https://x', ...dazu })
const TITELN = [
  { id: 1, streams: [weg('netflix', { dub: true })] },
  { id: 2, streams: [weg('netflix')] },
  { id: 3, streams: [weg('netflix', { dub: false })] },
  { id: 4 },
  { id: 5, streams: [weg('netflix', { dubQuelle: 'justwatch', dubStand: '2027-01-01' })] },
  { id: 6, streams: [weg('netflix')] },
]
const urteil = wegeUrteil(TITELN, [{ titleId: 6, platform: 'netflix', sprache: 'omu' }])
assert.deepEqual([1, 2, 3, 4, 5, 6].map((id) => urteil('netflix', [id])), [false, true, true, true, false, false])
assert.equal(urteil('primevideo', [1]), true, 'ein Weg nur bei einem anderen Anbieter ist keiner')
assert.equal(urteil('netflix', []), null, 'ohne Titel')
assert.equal(urteil('netflix', [99]), null, 'Titel nicht im Bestand')
assert.equal(urteil('netflix', [99, 2, 4]), true, 'alle bekannten Titel einig')
assert.equal(urteil('netflix', [1, 2]), null, 'die möglichen Titel widersprechen sich')

/* `bezug` des Laufs gilt je Meldung; die Arbeitsliste wird dann nicht gefragt. */
assert.deepEqual([...urteile({ liegt: { g: [10, 11, 12] }, bezug: { 'netflix 2': [10], 'netflix 1,5': [11] } }, [{ grund: 'g', plattform: 'netflix', vorschlag: [2] }], urteil)], [[10, true], [11, false]])
/* Jeder Titel des Bezugs zählt: Erst der zweite widerspricht dem ersten (in beide Richtungen) oder ist überhaupt im Bestand. */
assert.deepEqual([...urteile({ bezug: { 'netflix 1,2': [13], 'netflix 2,1': [14], 'netflix 99,2': [15], 'netflix 99,1': [16] } }, [], urteil)], [[13, null], [14, null], [15, true], [16, false]])

/* Stand ohne `bezug`: die Arbeitsliste, Grund für Grund. */
const zeile = (plattform, name, ids, zuTun) => `| ${plattform} | https://x/u | ${name} | dub | ${ids.map((id) => `[T](https://anilist.co/anime/${id})`).join('<br>') || '—'} | ${zuTun} |`
const ZEILEN = listenZeilen([
  '| Anbieter | Gemeldete Adresse | Name laut Seite | Befund | Vorschlag | Zu tun |',
  zeile('netflix', 'A', [2], 'Vorschlag bestätigen, dann Adresse eintragen'),
  zeile('netflix', 'B', [1, 5], 'Vorschlag bestätigen, dann Adresse eintragen'),
  zeile('netflix', '—', [], 'Titel von Hand suchen'),
  zeile('netflix', 'D | E', [4], 'nichts — wir führen dort keinen Verweis'),
  zeile('netflix', 'F', [2], 'Ausgabe klären'),
  zeile('primevideo', 'G', [1], 'Ausgabe klären'),
  zeile('netflix', 'H', [2], 'Folgenzählung klären'),
  zeile('netflix', 'I', [1], 'Staffel 1 prüfen'),
].join('\n'))
assert.equal(ZEILEN.length, 8, 'die Kopfzeile zählt nicht')
assert.deepEqual(ZEILEN.map((z) => z.grund).slice(0, 4), [
  'Nur ein ähnlicher Name zu „A“: Folgen vergleichen',
  'Mehrere Titel passen zu „B“: Folgen vergleichen',
  'Kein Titel passt zu der Seite https://x/u: Titel suchen, sonst anlegen',
  'Nur ein ähnlicher Name zu „D | E“: Folgen vergleichen',
])
const ausListe = urteile({ liegt: {
  'Nur ein ähnlicher Name zu „A“: Folgen vergleichen': [1],
  'Mehrere Titel passen zu „B“: Folgen vergleichen': [2],
  'Ausgabe klären': [3, 4],
  'Ausgabe klären; Folgenzählung klären': [5],
  'Folgenzählung klären; Staffel 1 prüfen': [6],
  'Folgenzählung klären; Netflix-Umleitung': [7],
} }, ZEILEN, urteil)
assert.deepEqual([...ausListe], [[1, true], [2, false], [3, true], [4, true], [5, true], [6, null]])

/* Nennt die Liste den ganzen Satz samt „;“, wird er nicht zerlegt. */
const GANZ = listenZeilen(zeile('netflix', 'J', [2], 'Beleg prüfen; Staffel klären'))
assert.deepEqual([...urteile({ liegt: { 'Beleg prüfen; Staffel klären': [8] } }, GANZ, urteil)], [[8, true]])

/* Gleichstand: nach dem Namen, auch ohne Vermerke und Urteile. */
assert.deepEqual(ursachen({ 'x klären': [1], 'w klären': [2] }).map((u) => [u.ursache, u.unbestimmt]), [['w klären', 1], ['x klären', 1]])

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
  for (const datei of [LIEGEN, TITEL[0], LISTE]) mkdirSync(dirname(join(wurzel, datei)), { recursive: true })
  writeFileSync(join(wurzel, LIEGEN), JSON.stringify({ liegt: LIEGT, verworfen: [] }))
  TITEL.forEach((datei, i) => writeFileSync(join(wurzel, datei), JSON.stringify(TITELN.slice(i * 2, i * 2 + 2))))
  writeFileSync(join(wurzel, RELEASES), JSON.stringify([{ titleId: 6, platform: 'netflix', sprache: 'omu' }]))
  assert.equal(lauf().status, 0, 'ohne Arbeitsliste')
  writeFileSync(join(wurzel, LISTE), zeile('netflix', 'F', [6], 'Ausgabe klären'))
  assert.match(lauf().stdout, /\nNutzen 0 · ohne Nutzen 4 · Titel nicht bestimmbar 9\n/, 'Titel 6 aus der dritten Datei, sein Release nennt nur Untertitel')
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
console.log('Prüfbereich des Zuordners: nach Ursache, nützlichste zuerst, Versuche nur mit Beleg.')
