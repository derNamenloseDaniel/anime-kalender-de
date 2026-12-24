/**
 * Prime-Belege von Staffeln, die auf der Seite einer Schwesterstaffel lagen (Issue 8049 G): Wo Messung und aniSearch dieselbe eigene
 * Seite nennen, führt der Beleg dorthin, und der Weg mit der alten Adresse wird darauf berichtigt. Ohne Netz.
 *
 *   npx tsx pipeline/check-prime-seite-je-staffel.ts
 */
import assert from 'node:assert/strict'
import { belegFuerAus, checksNachPlattform } from './bau/09-1-1-beleg-index.ts'
import { ladeHandbelege } from './lib/dub-confirmed.ts'

const SEITE = 'https://www.amazon.de/gp/video/detail/'
const alleChecks = ladeHandbelege()
const { belegFuer } = belegFuerAus({ ...checksNachPlattform({ alleChecks }), alleChecks })

for (const [id, alt, neu] of [[21364, 'B0DNDCFJ4N', 'B0DNDD5YX2'], [4765, 'B0C8WS43WW', 'B0G1KJL6FL']] as const) {
  const beleg = belegFuer(id, 'primevideo', SEITE + alt, 1)
  assert.equal(beleg?.url, SEITE + neu, `${id}: der Beleg zeigt nicht auf die eigene Seite`)
  assert.equal(beleg?.dub, true, `${id}: der Beleg gilt weiter`)
  assert.ok(!alleChecks.some((c) => c.anilistId === id && c.url === SEITE + alt), `${id}: an der alten Adresse hängt noch ein Beleg`)
}
console.log('check-prime-seite-je-staffel: 2 Adressen berichtigt ✓')
