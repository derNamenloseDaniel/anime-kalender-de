/* Kanten der News-Kacheln: feste Farben statt Browser. Der Lauf im Browser steht in `check:ansichten-desktop`. */
import assert from 'node:assert/strict'
import { ergebnis, kantenFehler, OHNE_BANNER, ohneBanner, punkte, STAENDE, zustandFehler } from './news-ecken-messen.mjs'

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

/* Große Kachel ohne Banner: die Spalte unter dem Cover, die umgeschriebenen News-Dateien und der Stand der Bilder. */
assert.deepEqual(punkte({ x: 12.4, y: 100.6, w: 335.4, h: 252 }, 0.75).slice(8), [[264, 349], [264, 352], [264, 353], [264, 355]], 'Unterkante bei drei Vierteln')
const COVER = 'https://image.tmdb.org/t/p/w342/messung.jpg'
const meldungen = [{ titelId: 900001, banner: 'https://image.tmdb.org/t/p/w500/a.jpg', cover: 'a' }, { titelId: 900002, cover: 'b' }]
const umgeschrieben = [{ titelId: 900001, cover: COVER }, { titelId: 900002, cover: COVER }]
assert.deepEqual(ohneBanner(meldungen), umgeschrieben, 'news.json ist eine Liste')
assert.deepEqual(ohneBanner({ titles: [1, 2], news: meldungen }), { titles: [1, 2], news: umgeschrieben }, 'Kopf und Rest tragen sie unter `news`')
assert.equal(meldungen[0].banner.endsWith('a.jpg'), true, 'die Vorlage bleibt')

assert.deepEqual(OHNE_BANNER, [
  { name: 'große Kachel', selektor: '[data-aufmacher]' },
  { name: 'große Kachel unter dem Cover', selektor: '[data-aufmacher]', spalte: 0.75 },
], 'Mitte und unter dem Cover')
assert.deepEqual(STAENDE, [{ name: 'beide Bilder', bilder: 2 }, { name: 'nur leichtes Bild', bilder: 1 }])

const cover = { sichtbar: true, anteil: 0.56 }
const weg = { sichtbar: false, anteil: 1 }
assert.deepEqual(zustandFehler('x', [cover, cover], 2), [])
assert.deepEqual(zustandFehler('x', [cover, weg], 1), [], 'ein ausgeblendetes zählt nicht, auch nicht als Banner')
assert.deepEqual(zustandFehler('x', [cover, weg], 2), ['x: 1 statt 2 Bilder in der großen Kachel zu sehen'])
assert.deepEqual(zustandFehler('x', [cover, cover], 1), ['x: 2 statt 1 Bilder in der großen Kachel zu sehen'])
assert.deepEqual(zustandFehler('x', [cover, { sichtbar: true, anteil: 0.57 }], 2), ['x: ein Bild füllt die große Kachel (Banner statt Cover)'])
assert.deepEqual(ergebnis('x', [{ art, kacheln: [heil] }], ['x: falscher Stand']), { fehler: ['x: falscher Stand'], zeile: 'News-Kanten x: 1x Gesicht des Tages, 1 Fehler' })
console.log('news-ecken-messen.test: ok')
