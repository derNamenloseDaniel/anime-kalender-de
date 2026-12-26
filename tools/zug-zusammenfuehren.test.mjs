/**
 * Tests für tools/zug-zusammenfuehren.mjs mit festen Texten (git als Attrappe, die nur Blobs liefert). Den Ablauf mit echtem git prüft
 * tools/zug-fahrt-historie.test.mjs. Aufruf: node tools/zug-zusammenfuehren.test.mjs
 */
import assert from 'node:assert/strict'
import { fuehreDateiZusammen, kannZusammenfuehren, konfliktStufen, zusammenText } from './zug-zusammenfuehren.mjs'

const HISTORIE = ['data', 'news-historie.json'].join('/')
const [A, B, C] = ['a', 'b', 'c'].map((z) => z.repeat(40))

const [PLAKATE, DISC] = ['tmdb-poster.json', 'disc-ausgaben.json'].map((n) => ['data', n].join('/'))

// Nur diese drei haben einen Zusammenführer; Nachbarn mit ähnlichem Namen und die Cartoons nicht.
for (const d of [HISTORIE, PLAKATE, DISC]) assert.equal(kannZusammenfuehren(d), true, d)
for (const d of ['news-historie.json', `x/${HISTORIE}`, `${HISTORIE}.bak`, ...['synchro-historie', 'tmdb-banner', 'tmdb-poster-grund', 'cartoons'].map((n) => ['data', `${n}.json`].join('/'))]) assert.equal(kannZusammenfuehren(d), false, d)

// Stufen: drei Dateien, die mittlere mit Leerzeichen und nur zwei Fassungen; nach dem leeren Feld kommt nichts mehr dazu (Meldungen von merge-tree).
const eintrag = (blob, stufe, datei) => `100644 ${blob} ${stufe}\t${datei}\0`
const drei = (d) => eintrag(A, 1, d) + eintrag(B, 2, d) + eintrag(C, 3, d)
const stufen = konfliktStufen(`${drei('a.json')}${eintrag(A, 1, 'b c.json')}${eintrag(C, 3, 'b c.json')}${drei(HISTORIE)}\0${eintrag(A, 1, 'spaeter.json')}`)
assert.deepEqual([...stufen], [
  ['a.json', { 1: A, 2: B, 3: C }],
  ['b c.json', { 1: A, 3: C }],
  [HISTORIE, { 1: A, 2: B, 3: C }],
])
assert.equal(konfliktStufen('').size, 0)

/** Zusammenführen mit den Texten Basis, Zug, main; `fehlt` lässt eine Stufe weg. */
const fuehre = (texte, fehlt = 0, datei = HISTORIE) => {
  const blobs = { [A]: texte[0], [B]: texte[1], [C]: texte[2] }
  const git = (a) => {
    assert.deepEqual(a.slice(0, 2), ['cat-file', 'blob'])
    return blobs[a[2]]
  }
  const ausgabe = [A, B, C].map((blob, i) => (i + 1 === fehlt ? '' : eintrag(blob, i + 1, datei))).join('')
  return fuehreDateiZusammen(git, datei, konfliktStufen(ausgabe))
}
const basis = '{"zuerst":{"k1":"1","k2":"2"},"anbieter":{"k3":"3"}}'
const zug = '{"zuerst":{"k1":"1","k2":"2","k4":"z","k5":"z"},"anbieter":{"k3":"z"}}'
const main = '{"zuerst":{"k1":"1","k2":"m"},"anbieter":{"k3":"3","k6":"m"}}'
const kopf = `${HISTORIE} (aus dem Zug auf den Stand von main übertragen: `

assert.deepEqual(fuehre([basis, zug, main]), { text: '{"zuerst":{"k1":"1","k2":"m","k4":"z","k5":"z"},"anbieter":{"k3":"z","k6":"m"}}', meldung: `${kopf}zuerst 2, anbieter 1)` })
// Zeilenende wie auf main; null übernommene Schlüssel stehen nicht im Log.
assert.deepEqual(fuehre([basis, '{"zuerst":{"k1":"1","k2":"2"},"anbieter":{"k3":"z"}}\n', `${main}\n`]), { text: '{"zuerst":{"k1":"1","k2":"m"},"anbieter":{"k3":"z","k6":"m"}}\n', meldung: `${kopf}anbieter 1)` })
assert.equal(fuehre([basis, main, main]).meldung, `${kopf}nichts)`)

// Halt mit Grund: jede fehlende Fassung, Widerspruch, je Fassung anderes Format, doppelter Schlüssel, Konfliktmarken in der gemeinsamen Basis (mehrere Merge-Basen).
for (const n of [1, 2, 3]) assert.deepEqual(fuehre([basis, zug, main], n), { grund: 'auf einer Seite neu angelegt oder gelöscht' }, `Stufe ${n}`)
assert.deepEqual(fuehreDateiZusammen(() => basis, HISTORIE, new Map()), { grund: 'auf einer Seite neu angelegt oder gelöscht' })
assert.deepEqual(fuehre([basis, basis.replace('"3"', '"z"'), basis.replace('"3"', '"m"')]), { grund: 'Widerspruch bei anbieter/k3: PR und main ändern es verschieden' })
const huebsch = (t) => JSON.stringify(JSON.parse(t), null, 2)
for (const texte of [[huebsch(basis), zug, main], [basis, huebsch(zug), main], [basis, zug, huebsch(main)], [basis, zug, `${main}\n\n`], [basis, zug, main.replace('"k6":"m"', '"k6":"m","k6":"n"')]]) {
  assert.deepEqual(fuehre(texte), { grund: 'nicht einzeiliges JSON ohne doppelte Schlüssel' })
}
const marken = fuehre([`<<<<<<< Temporary merge branch 1\n${zug}\n=======\n${main}\n>>>>>>> Temporary merge branch 2\n`, zug, main])
assert.equal(marken.text, undefined)
assert.match(marken.grund, /JSON/)
assert.ok(!marken.grund.includes('\n'), 'Grund bleibt eine Zeile')

assert.deepEqual(fuehreDateiZusammen(() => { throw new Error('fatal: Not a valid object name\nmehr') }, HISTORIE, konfliktStufen(drei(HISTORIE))), { grund: 'fatal: Not a valid object name' })

// Plakate: Kennung für Kennung, darin Feld für Feld; `null` („kein Plakat“) und „fehlt“ sind Werte.
const bild = (p, mehr = {}) => ({ p, w: 1000, h: 1500, l: 'en', inhaltAm: 'alt', ...mehr })
const karte = (o) => JSON.stringify(o)
const plakate = (b, z, m) => fuehre([karte(b), karte(z), karte(m)], 0, PLAKATE)
const zahl = (datei, n) => `${datei} (aus dem Zug auf den Stand von main übertragen: ${n ? `Einträge ${n}` : 'nichts'})`
const PB = { 1: bild('a'), 2: bild('b'), 3: null, 4: bild('d'), 5: bild('e') }
assert.deepEqual(plakate(PB, { 1: bild('a'), 2: bild('z'), 3: bild('c'), 5: bild('e'), 7: null }, { 1: bild('a', { inhaltAm: 'neu' }), 2: bild('b'), 3: null, 4: bild('d'), 5: bild('e', { inhaltAm: 'neu' }), 6: bild('f') }), {
  text: karte({ 1: bild('a', { inhaltAm: 'neu' }), 2: bild('z'), 3: bild('c'), 5: bild('e', { inhaltAm: 'neu' }), 6: bild('f'), 7: null }),
  meldung: zahl(PLAKATE, 4),
})
// Zeilenende: wie der schreibende Lauf immer ohne, auch wenn eine Fassung von Hand eines trägt.
assert.deepEqual(fuehre([karte(PB), karte(PB), `${karte(PB)}\n`], 0, PLAKATE), { text: karte(PB), meldung: zahl(PLAKATE, 0) })
// Zug und main gleich: nichts zu übertragen.
assert.deepEqual(plakate(PB, { ...PB, 2: bild('z') }, { ...PB, 2: bild('z') }), { text: karte({ ...PB, 2: bild('z') }), meldung: zahl(PLAKATE, 0) })
// Neues Bild von main, neuer Abruftag vom Zug: ebenso.
assert.equal(plakate({ 1: bild('a') }, { 1: bild('a', { inhaltAm: 'neu' }) }, { 1: bild('m') }).text, karte({ 1: bild('m', { inhaltAm: 'neu' }) }))
// Neues Bild vom Zug, neuer Abruftag von main: verschiedene Felder, das Bild bleibt ganz.
assert.equal(plakate({ 1: bild('a') }, { 1: bild('z', { w: 2000 }) }, { 1: bild('a', { inhaltAm: 'neu' }) }).text, karte({ 1: bild('z', { w: 2000, inhaltAm: 'neu' }) }))
// Ein japanisches Plakat bringt `nurJa` mit, an der Stelle, an die der Abruf es setzt (hinten).
assert.equal(plakate({ 1: bild('a') }, { 1: bild('z', { l: 'ja', nurJa: true }) }, { 1: bild('a', { inhaltAm: 'neu' }) }).text, karte({ 1: bild('z', { l: 'ja', inhaltAm: 'neu', nurJa: true }) }))
const halt = (id, was = 'PR und main ändern es verschieden') => ({ grund: `Widerspruch bei ${id}: ${was}` })
const gemischt = halt('1', 'Zug und main ändern dasselbe Plakat verschieden')
assert.deepEqual(plakate({ 1: bild('a') }, { 1: bild('z') }, { 1: bild('m') }), halt('/1/p'))
assert.deepEqual(plakate({ 3: null }, { 3: bild('z') }, { 3: bild('m') }), halt('/3/p'))
// Pfad von einer, je ein Bildfeld von der anderen Seite: kein Widerspruch im Feld, aber ein Mischbild.
for (const feld of [{ w: 2 }, { h: 2 }, { l: 'de' }, { nurJa: true }]) {
  assert.deepEqual(plakate({ 1: bild('a') }, { 1: bild('z') }, { 1: bild('a', feld) }), gemischt, `main ${karte(feld)}`)
  assert.deepEqual(plakate({ 1: bild('a') }, { 1: bild('a', feld) }, { 1: bild('m') }), gemischt, `Zug ${karte(feld)}`)
}
// Löschen oder „kein Plakat“ gegen eine Änderung derselben Kennung: in beide Richtungen ein Halt, nie ein halber Eintrag.
for (const [z, m] of [[{}, { 1: bild('m') }], [{ 1: bild('z') }, {}], [{ 1: null }, { 1: bild('m') }], [{ 1: bild('z') }, { 1: null }], [{}, { 1: null }]]) {
  assert.deepEqual(plakate({ 1: bild('a') }, z, m), halt('/1'), `${karte(z)} ${karte(m)}`)
}

// Disc-Ausgaben: je Kennung eine Liste, die als Ganzes gilt.
const disc = (b, z, m) => fuehre([karte(b), karte(z), karte(m)], 0, DISC)
const D = { 1: [{ edition: 'a' }], 2: [{ edition: 'b' }] }
assert.deepEqual(disc(D, { 1: [{ edition: 'a' }, { edition: 'z' }], 2: D[2], 4: [] }, { 1: D[1], 2: [{ edition: 'm' }], 3: [] }), {
  text: karte({ 1: [{ edition: 'a' }, { edition: 'z' }], 2: [{ edition: 'm' }], 3: [], 4: [] }),
  meldung: zahl(DISC, 2),
})
assert.deepEqual(disc(D, { ...D, 1: [{ edition: 'a', datum: 'z' }] }, { ...D, 1: [{ edition: 'm' }] }), halt('/1'))

assert.equal(zusammenText(), '')
assert.equal(zusammenText(['a (x)']), 'ACHTUNG, Konflikt zusammengeführt statt angehalten: a (x)')
assert.equal(zusammenText([]), '')
assert.equal(zusammenText(['a (x)', 'b (y)']), 'ACHTUNG, Konflikt zusammengeführt statt angehalten: a (x); b (y)')
console.log('zug-zusammenfuehren.test: alle Fälle grün')
