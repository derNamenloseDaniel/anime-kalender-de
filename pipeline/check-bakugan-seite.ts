/**
 * Die Prime-Belege von „Neu Vestroia“ und den „Gundalianern“ führen auf die gemessene Staffelseite, nicht auf die Sammeladresse
 * der ersten Staffel (Issue 8049 C). Belegt durch die Seitenadresse der Messung (Notiz) und denselben Verweis bei aniSearch.
 *
 *   npx tsx pipeline/check-bakugan-seite.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { belegFuerAus, checksNachPlattform } from './bau/09-1-1-beleg-index.ts'
import { ladeHandbelege } from './lib/dub-confirmed.ts'

const SAMMEL = 'https://www.amazon.de/gp/video/detail/B09B5JH5FM'
const alleChecks = ladeHandbelege()
const { belegFuer } = belegFuerAus({ ...checksNachPlattform({ alleChecks }), alleChecks })
const anisearch = JSON.parse(readFileSync(new URL('../data/anisearch.json', import.meta.url), 'utf8'))
const titeldaten = (id: number): string => JSON.stringify(anisearch[String(id)] ?? '')

for (const [id, asin] of [[5337, 'B09BYF9TS2'], [7334, 'B09C148HDL']] as const) {
  const beleg = belegFuer(id, 'primevideo', SAMMEL, 1)
  assert.equal(beleg?.url, `https://www.amazon.de/gp/video/detail/${asin}`, `${id}: der Beleg zeigt nicht auf die gemessene Seite`)
  assert.equal(beleg?.dub, true, `${id}: der Beleg gilt weiter`)
  assert.ok(beleg?.note?.includes(`Seitenadresse: ${asin}`), `${id}: die Messung nennt diese Seite nicht`)
  assert.ok(titeldaten(id).includes(`amazon.de/dp/${asin}`), `${id}: aniSearch führt diese Seite nicht`)
}
/* Die erste Reihe bleibt, wo sie ist: dort ist die Sammeladresse die eigene Seite. */
assert.equal(belegFuer(2156, 'primevideo', SAMMEL, 2)?.url, SAMMEL, '2156: Staffel 1 behält die Adresse')
console.log('check-bakugan-seite: 2 Titel auf der gemessenen Seite ✓')
