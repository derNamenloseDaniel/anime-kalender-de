/** Das Merkmal `kommtAm` der Erweiterungsliste (`tools/netflix-kommt-am.mjs`): angekündigt, abrufbar, unbekannt. */
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { ergaenzeKommtAm } from './netflix-kommt-am.mjs'

const release = (platform, titleId, url, tag) => ({ platform, titleId, platformUrl: url, schedule: { firstEpisodeDate: tag } })
const liste = () => ({ 81172267: { staffeln: [{ id: 129610 }] }, 80107103: { staffeln: [{ id: 21 }] }, 82116553: { staffeln: [{ id: 220622 }] } })

test('kein Release der Adresse: kommtAm ist null (bei uns abrufbar)', () => {
  const offen = ergaenzeKommtAm(liste(), [release('netflix', 1, 'https://www.netflix.com/title/999', '2027-01-01')])
  assert.equal(offen[81172267].kommtAm, null)
})

test('Release mit Termin über die Adresse: kommtAm ist der Termin', () => {
  const offen = ergaenzeKommtAm(liste(), [release('netflix', 21, 'https://www.netflix.com/title/80107103', '2027-02-04')])
  assert.equal(offen[80107103].kommtAm, '2027-02-04')
  assert.equal(offen[81172267].kommtAm, null)
})

test('Release nur über die Titelkennung einer Staffel zählt auch', () => {
  const offen = ergaenzeKommtAm(liste(), [release('netflix', 220622, 'https://www.netflix.com/title/1', '2027-06-25')])
  assert.equal(offen[82116553].kommtAm, '2027-06-25')
})

test('mehrere Termine: der späteste gilt', () => {
  const offen = ergaenzeKommtAm(liste(), [
    release('netflix', 21, 'https://www.netflix.com/title/80107103', '2026-07-01'),
    release('netflix', 21, 'https://www.netflix.com/title/80107103', '2027-02-04'),
  ])
  assert.equal(offen[80107103].kommtAm, '2027-02-04')
})

test('Release einer anderen Plattform zählt nicht', () => {
  const offen = ergaenzeKommtAm(liste(), [release('primevideo', 21, 'https://www.netflix.com/title/80107103', '2027-02-04')])
  assert.equal(offen[80107103].kommtAm, null)
})

test('Releases nicht lesbar: das Merkmal fehlt ganz', () => {
  const offen = ergaenzeKommtAm(liste(), null)
  assert.equal('kommtAm' in offen[81172267], false)
})
