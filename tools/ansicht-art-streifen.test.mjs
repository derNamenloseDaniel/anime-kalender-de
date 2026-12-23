/** Die Regeln der Streifen-Messung (`ansicht-art-streifen.mjs`) und ihr Aufruf in `ansicht-bild.mjs`. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lageFehlerStreifen, punkteStreifen, TITEL } from './ansicht-art-streifen.mjs'

const p = { l: 16, t: 160, r: 136, b: 340 }
const gut = { p, s: { l: 16, t: 312, r: 136, b: 340 }, klick: true }
assert.deepEqual(lageFehlerStreifen(gut), [])
assert.equal(lageFehlerStreifen({ ...gut, s: { ...gut.s, b: 341 } }).length, 1, 'Unterkante')
assert.equal(lageFehlerStreifen({ ...gut, s: { ...gut.s, l: 18 } }).length, 1, 'linke Kante')
assert.equal(lageFehlerStreifen({ ...gut, s: { ...gut.s, r: 134 } }).length, 1, 'rechte Kante')
assert.equal(lageFehlerStreifen({ ...gut, klick: false }).length, 1, 'Klickziel')

const punkte = punkteStreifen(120, 180, 8)
assert.equal(punkte.gleich.length, 7)
for (const [name, x, y] of punkte.gleich) {
  const imStreifen = x > 8 && x < 127 && y > 160 && y < 187
  assert.ok(!imStreifen, `${name} liegt nicht in der Streifenfläche`)
}
assert.deepEqual(punkte.sichtbar, [14, 183], 'Messpunkt der Fläche liegt im Streifen')
assert.deepEqual(TITEL.map(([, ak]) => ak), [8035, 7025])

const aufrufer = readFileSync(new URL('./ansicht-bild.mjs', import.meta.url), 'utf8')
assert.ok(aufrufer.includes('if (await meldeArtStreifen({'), 'ansicht-bild.mjs misst den Streifen und wertet das Ergebnis')
console.log('ansicht-art-streifen.test: ok')
