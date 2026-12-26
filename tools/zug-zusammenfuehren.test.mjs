/**
 * Tests für tools/zug-zusammenfuehren.mjs mit festen Texten (git als Attrappe, die nur Blobs liefert). Den Ablauf mit echtem git prüft
 * tools/zug-fahrt-historie.test.mjs. Aufruf: node tools/zug-zusammenfuehren.test.mjs
 */
import assert from 'node:assert/strict'
import { fuehreDateiZusammen, kannZusammenfuehren, konfliktStufen, zusammenText } from './zug-zusammenfuehren.mjs'

const HISTORIE = ['data', 'news-historie.json'].join('/')
const [A, B, C] = ['a', 'b', 'c'].map((z) => z.repeat(40))

// Nur die News-Historie hat einen Zusammenführer; Nachbarn mit ähnlichem Namen nicht.
assert.equal(kannZusammenfuehren(HISTORIE), true)
for (const d of ['news-historie.json', `x/${HISTORIE}`, `${HISTORIE}.bak`, ['data', 'synchro-historie.json'].join('/')]) assert.equal(kannZusammenfuehren(d), false, d)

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
const fuehre = (texte, fehlt = 0) => {
  const blobs = { [A]: texte[0], [B]: texte[1], [C]: texte[2] }
  const git = (a) => {
    assert.deepEqual(a.slice(0, 2), ['cat-file', 'blob'])
    return blobs[a[2]]
  }
  const ausgabe = [A, B, C].map((blob, i) => (i + 1 === fehlt ? '' : eintrag(blob, i + 1, HISTORIE))).join('')
  return fuehreDateiZusammen(git, HISTORIE, konfliktStufen(ausgabe))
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

assert.equal(zusammenText(), '')
assert.equal(zusammenText(['a (x)']), 'ACHTUNG, Konflikt zusammengeführt statt angehalten: a (x)')
assert.equal(zusammenText([]), '')
assert.equal(zusammenText(['a (x)', 'b (y)']), 'ACHTUNG, Konflikt zusammengeführt statt angehalten: a (x); b (y)')
console.log('zug-zusammenfuehren.test: alle Fälle grün')
