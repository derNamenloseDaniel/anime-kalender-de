/**
 * Eine Nummer, eine Zeile (30.10.2026): Zeilen aus `data/anisearch-folgen.json` wörtlich (aniSearch 17808, 3663, 16205, 17327).
 * Ergänzende Zeilen werden eine, widersprechende (echte Doppelungen) bleiben beide; der Bestandswächter kennt nur die vermerkten.
 */
import assert from 'node:assert/strict'
import { doppelteNummern, eineZeileJeNummer, ohneGeschaetzteUeberzahl, ohneKeineFolge, unerlaubteDoppelte, type NummernFolge } from './bau/folgen-nummern.ts'

const siebenSchatten: NummernFolge[] = [
  { nr: 1, datum: '2022-10-27', minuten: 2, ja: 'Operation 1: Shichi Kage wa Sakusen o Seikou Sasetai! (オペレーション.1「七陰は作戦を成功させたい!」)' },
  { nr: 1, minuten: 2, de: 'Operation 1: Schattenwahrheiten! Die Sieben Schatten wollen ihren Auftrag erfüllen!' },
  { nr: 2, minuten: 2, de: 'Operation 2: Schattenwahrheiten! Die Sieben Schatten wollen eine schöne Kriegsgeschichte!' },
]
const a = eineZeileJeNummer(siebenSchatten)
assert.equal(a.verschmolzen, 1)
assert.deepEqual(a.folgen.map((x) => x.nr), [1, 2])
assert.equal(a.folgen[0].datum, '2022-10-27')
assert.match(a.folgen[0].de ?? '', /^Operation 1: Schattenwahrheiten/)
assert.match(a.folgen[0].ja ?? '', /^Operation 1: Shichi Kage/)

/* Zweite Zeile ohne Titel (1575, Folge 8): Datum und Titel der ersten bleiben, die Zeile entfällt. */
const ritter: NummernFolge[] = [
  { nr: 8, datum: '2006-11-24', minuten: 24, de: 'Die Schwarzen Ritter', en: 'The Black Knights' },
  { nr: 8, minuten: 24 },
]
const b = eineZeileJeNummer(ritter)
assert.deepEqual([b.folgen.length, b.verschmolzen, b.folgen[0].de], [1, 1, 'Die Schwarzen Ritter'])
/* Reihenfolge der Zeilen gleich: die ergänzende Zeile zuerst. */
assert.equal(eineZeileJeNummer([...ritter].reverse()).folgen[0].datum, '2006-11-24')

/* Echte Doppelungen: Teil 1 und Teil 2 (17327) mit eigenem Datum, Titel und Minuten bleiben beide. */
const teile: NummernFolge[] = [
  { nr: 13, datum: '2022-06-24', minuten: 15, de: 'Verliere bei der Trainingsreise nicht das Ziel aus den Augen (Teil 1)' },
  { nr: 13, datum: '2022-08-24', minuten: 9, de: 'Verliere bei der Trainingsreise nicht das Ziel aus den Augen (Teil 2)' },
]
const c = eineZeileJeNummer(teile)
assert.deepEqual([c.folgen.length, c.verschmolzen], [2, 0])
/* Nur der Titel widerspricht (16205, Nummer 10 zweimal, gleiche Minuten; die zweite ist eine Zusammenfassung, sie fällt über `KEINE_FOLGE`, nicht hier). */
const d = eineZeileJeNummer([
  { nr: 10, datum: '2021-12-26', minuten: 24, de: 'Alles, was übrig ist' },
  { nr: 10, datum: '2022-03-05', minuten: 24, de: 'Ich will wenigstens ein Mensch sein' },
])
assert.deepEqual([d.folgen.length, d.verschmolzen], [2, 0])
/* Drei Zeilen: die dritte passt nur zur zweiten. */
const e = eineZeileJeNummer([
  { nr: 5, de: 'A' },
  { nr: 5, de: 'B' },
  { nr: 5, minuten: 24, de: 'B' },
])
assert.deepEqual([e.folgen.length, e.verschmolzen, e.folgen[1].minuten], [2, 1, 24])
/* Eindeutig und leer bleiben gleich. */
assert.deepEqual(eineZeileJeNummer([{ nr: 1 }, { nr: 2 }]), { folgen: [{ nr: 1 }, { nr: 2 }], verschmolzen: 0 })
assert.deepEqual(eineZeileJeNummer([]), { folgen: [], verschmolzen: 0 })

/* Wächter-Regel: doppelt → gemeldet, eindeutig → nicht, vermerkte echte Doppelung → erlaubt, aber nur für ihren Titel und ihre Nummer. */
assert.deepEqual(doppelteNummern([1, 2, 3, 3, 4, 4, 4]), [3, 4])
assert.deepEqual(doppelteNummern([1, 2, 3]), [])
assert.deepEqual(unerlaubteDoppelte(999999, [1, 2, 2]), [2])
assert.deepEqual(unerlaubteDoppelte(151126, [12, 13, 13, 14]), [])
assert.deepEqual(unerlaubteDoppelte(151126, [12, 13, 13, 14, 14]), [14])
assert.deepEqual(unerlaubteDoppelte(151126, [10, 10]), [10])
assert.deepEqual(unerlaubteDoppelte(131586, [13, 13]), [13])
assert.deepEqual(unerlaubteDoppelte(131586, [10, 10]), [10])
assert.deepEqual(unerlaubteDoppelte(877, [11, 11]), [11])

/* Zeilen, die keine Folge sind (N-220): Zeilen wörtlich aus data/anisearch-folgen.json (16205, 17327, 12294). */
const zeile = (nr: number, rest: Partial<NummernFolge> = {}): NummernFolge => ({ nr, ...rest })
/* 131586: Folge 10 zweimal; nur die Zusammenfassung vom 05.03.2022 fällt, die Ausstrahlung vom 26.12.2021 bleibt. */
const bis86 = [zeile(10, { datum: '2021-12-26', minuten: 24, de: 'Alles, was übrig ist' }), zeile(10, { datum: '2022-03-05', minuten: 24, de: 'Ich will wenigstens ein Mensch sein' }), zeile(11, { datum: '2022-03-12', minuten: 24, de: 'Shin' })]
assert.deepEqual(ohneKeineFolge(131586, bis86).map((x) => x.datum), ['2021-12-26', '2022-03-12'])
/* Dieselben Zeilen unter einem anderen Titel bleiben alle. */
assert.equal(ohneKeineFolge(999999, bis86).length, 3)
/* 151126: nur die leeren Zeilen 1 und 2; ein Teil mit Feldern (Nummer 13) und eine Nummer 1 mit Titel bleiben. */
const ovas = [zeile(1), zeile(13, { datum: '2022-06-24', minuten: 15, de: 'Teil 1' }), zeile(13, { datum: '2022-08-24', minuten: 9, de: 'Teil 2' }), zeile(2)]
assert.deepEqual(ohneKeineFolge(151126, ovas).map((x) => x.nr), [13, 13])
assert.deepEqual(ohneKeineFolge(151126, [zeile(1, { de: 'Titel' }), zeile(2, { minuten: 14 })]).map((x) => x.nr), [1, 2])
/* 188055: die leere Zeile 26 fällt, 25 und 27 mit Titel bleiben. */
const tayo = [zeile(25, { minuten: 11, de: 'Unser erster Tag im Schnee' }), zeile(26), zeile(27, { minuten: 11, de: 'Hanas besonderer Tag' })]
assert.deepEqual(ohneKeineFolge(188055, tayo).map((x) => x.nr), [25, 27])
assert.deepEqual(ohneKeineFolge(188055, [zeile(26, { de: 'x' })]).length, 1)
assert.equal(ohneKeineFolge(188055, [zeile(5)]).length, 1, 'eine leere Zeile mit anderer Nummer bleibt')

/* Geschätzte Überzahl (26.12.2026, Psyren 204011, aniSearch 21084 „vorläufige Schätzung“ 12, AniList 10): leere Zeilen über der Folgenzahl fallen. */
const psyren = [zeile(1, { de: 'Eine urbane Legende' }), ...Array.from({ length: 11 }, (_, i) => zeile(i + 2))]
const nummern = (f: NummernFolge[]): number[] => f.map((x) => x.nr)
assert.deepEqual(nummern(ohneGeschaetzteUeberzahl(psyren, 10, true, 6)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'Nummer 10 bleibt, 11 und 12 fallen')
assert.equal(ohneGeschaetzteUeberzahl(psyren, 10, false, 6).length, 12, 'feste aniSearch-Zahl: die Liste bleibt')
assert.equal(ohneGeschaetzteUeberzahl(psyren, undefined, true, 6).length, 12, 'ohne Folgenzahl bleibt die Liste')
assert.deepEqual(nummern(ohneGeschaetzteUeberzahl(psyren, 10, true, 11)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 'deutsch belegt bis 11: nur 12 fällt')
const mitFeld = [zeile(10), zeile(11, { minuten: 24 }), zeile(12, { datum: '2027-01-04' }), zeile(13, { ja: 'Titel' }), zeile(14)]
assert.deepEqual(nummern(ohneGeschaetzteUeberzahl(mitFeld, 10, true, 0)), [10, 11, 12, 13], 'eine Zeile mit Minuten, Datum oder Titel bleibt')

console.log('check-folgen-nummern: ok (Zusammenführen, echte Doppelungen, Wächter-Regel)')
