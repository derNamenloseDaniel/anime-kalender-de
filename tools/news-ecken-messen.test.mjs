/* Kanten der News-Kacheln: feste Farben statt Browser. Der Lauf im Browser steht in `check:ansichten-desktop`. */
import assert from 'node:assert/strict'
import { ergebnis, kantenFehler, punkte } from './news-ecken-messen.mjs'

assert.deepEqual(
  punkte({ x: 12.4, y: 100.6, w: 335.4, h: 252 }),
  [[12, 101], [10, 99], [347, 101], [349, 99], [12, 352], [10, 354], [347, 352], [349, 354], [180, 349], [180, 352], [180, 353], [180, 355]],
  'Ecken, Grund daneben, Unterkante',
)

const GRUND = [10, 11, 20]
const KACHEL = [120, 20, 130]
const heil = [GRUND, GRUND, GRUND, GRUND, GRUND, GRUND, GRUND, GRUND, KACHEL, KACHEL, GRUND, GRUND]
const mit = (i, farbe) => heil.map((f, n) => (n === i ? farbe : f))
const heller = (n) => [GRUND[0] + n, GRUND[1], GRUND[2]]

assert.deepEqual(kantenFehler(heil), [])
for (const [i, ecke] of [[0, 'oben links'], [2, 'oben rechts'], [4, 'unten links'], [6, 'unten rechts']]) {
  assert.deepEqual(kantenFehler(mit(i, KACHEL)), [`Ecke ${ecke} nicht rund`], ecke)
  assert.deepEqual(kantenFehler(mit(i, heller(24))), [], `${ecke}: Abstand 24 ist Kantenglättung`)
  assert.equal(kantenFehler(mit(i, heller(25))).length, 1, `${ecke}: Abstand 25 nicht mehr`)
}
/* Jede Ecke gegen ihren eigenen Grund: Über einem Bild sieht er oben anders aus als unten. */
const bunt = [40, 40, 90, 90, 140, 140, 190, 190].map((v) => [v, v, v])
assert.deepEqual(kantenFehler([...bunt, ...heil.slice(8)]), [])
assert.deepEqual(kantenFehler(mit(9, GRUND)), ['unterste Zeile sieht aus wie der Grund (Lücke)'])
assert.deepEqual(kantenFehler(mit(9, [255, 0, 255])), ['unterste Zeile 255,0,255 statt 120,20,130 (Verlauf endet vor der Kante)'])
assert.deepEqual(kantenFehler(mit(9, [255, 0, 255]), true), [], 'eine Rahmenlinie darf anders aussehen')
assert.equal(kantenFehler(mit(9, GRUND), true).length, 1, '… aber nicht fehlen')
assert.deepEqual(kantenFehler(mit(9, [144, 20, 130])), [], 'der Verlauf ändert sich je Zeile wenig')
assert.equal(kantenFehler(mit(9, [145, 20, 130])).length, 1)
assert.deepEqual(kantenFehler(mit(9, heller(24))), ['unterste Zeile sieht aus wie der Grund (Lücke)'], 'Abstand 24 zum Grund zählt noch als Lücke')
assert.deepEqual(kantenFehler(mit(10, [255, 0, 255])), ['direkt unter der Kante 255,0,255 statt 10,11,20'])
assert.deepEqual(kantenFehler(mit(10, heller(24))), [])

const art = { name: 'Gesicht des Tages' }
assert.deepEqual(ergebnis('360 px dunkel', [{ art, kacheln: [heil, mit(0, KACHEL)] }]), {
  fehler: ['360 px dunkel Gesicht des Tages 2: Ecke oben links nicht rund'],
  zeile: 'News-Kanten 360 px dunkel: 2x Gesicht des Tages, 1 Fehler',
})
assert.deepEqual(ergebnis('x', [{ art, kacheln: [] }]).fehler, ['x Gesicht des Tages: keine gefunden, nichts gemessen'])
assert.deepEqual(ergebnis('x', [{ art: { ...art, rand: true }, kacheln: [mit(9, [255, 0, 255])] }]).fehler, [], 'der Rahmen gilt je Art')
const zwei = ergebnis('x', [{ art, kacheln: [mit(9, [255, 0, 255])] }, { art: { name: 'Tagesausgabe', rand: true }, kacheln: [heil] }])
assert.equal(zwei.fehler.length, 1, 'ohne Rahmen zählt die unterste Zeile')
assert.equal(zwei.zeile, 'News-Kanten x: 1x Gesicht des Tages, 1x Tagesausgabe, 1 Fehler')
console.log('news-ecken-messen.test: ok')
