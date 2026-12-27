/**
 * Prüft `tools/offen-erschienen.mjs` mit fester Eingabe: Eine Staffel ist erst offen, wenn mehr Folgen
 * erschienen sind als belegt (Tokyo Revengers, 11.10.2026: 2 von 13 erschienen, beide belegt).
 * Aufruf: node tools/offen-erschienen.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brauchtUrteil, restStaffelnAb, restStaffelWartet, wartet } from './offen-erschienen.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'offen-erschienen-'))
mkdirSync(join(wurzel, 'public/data'), { recursive: true })
mkdirSync(join(wurzel, 'data'), { recursive: true })

const woechentlich = (titleId, platform, firstEpisodeDate, episodeCount) => ({
  titleId,
  platform,
  releaseType: 'weekly',
  schedule: { firstEpisodeDate, time: '19:00', episodeCount },
})
writeFileSync(
  join(wurzel, 'public/data/releases.json'),
  JSON.stringify([
    woechentlich(1, 'disneyplus', '2026-10-02', 13),
    woechentlich(2, 'disneyplus', '2026-10-02', 13),
    woechentlich(3, 'disneyplus', '2026-10-02', 13),
    woechentlich(4, 'disneyplus', '2026-11-20', 12),
    woechentlich(5, 'disneyplus', '2026-07-01', 12),
  ]),
)
writeFileSync(
  join(wurzel, 'data/dub-confirmed.yaml'),
  [
    '- anilistId: 1',
    '  platform: disneyplus',
    '  dub: true',
    '  dubRanges:',
    '    - { from: 1, to: 2, dub: true }',
    '- anilistId: 2',
    '  platform: disneyplus',
    '  dub: true',
    '  dubRanges:',
    '    - { from: 1, to: 1, dub: true }',
    '- anilistId: 3',
    '  platform: disneyplus',
    '  available: false',
    '',
  ].join('\n'),
)

/* Staffeln, die ein Disney+-Durchgang nicht fand, warten 180 Tage ab dem jüngsten Beleg, der seine Staffeln nennt (Die Simpsons, 27.12.2026). */
const durchgang = (anilistId, checkedAt, mehr = {}) => ({ anilistId, platform: 'disneyplus', checkedAt, staffelnGemessen: [1, 2], ...mehr })
assert.deepEqual(
  [...restStaffelnAb([null, durchgang(7, '2026-12-26'), durchgang(6, '2026-01-01'), durchgang(6, '2026-03-01'), durchgang(6, '2026-02-01'), durchgang(8, '2026-12-26', { staffelnGemessen: [] }), durchgang(9, undefined), durchgang(7, '2026-01-01', { platform: 'netflix' })])],
  [['7|disneyplus', '2027-06-24'], ['6|disneyplus', '2026-08-28'], ['7|netflix', '2026-06-30']],
  'je Titel und Anbieter der jüngste Durchgang plus 180 Tage; ohne Staffeln oder Datum keiner',
)
const rest = mkdtempSync(join(tmpdir(), 'offen-rest-'))
mkdirSync(join(rest, 'public/data'), { recursive: true })
mkdirSync(join(rest, 'data'), { recursive: true })
writeFileSync(join(rest, 'public/data/releases.json'), JSON.stringify([woechentlich(7, 'disneyplus', '2026-10-02', 13)]))
writeFileSync(join(rest, 'data/dub-confirmed.yaml'), "- anilistId: 7\n  platform: disneyplus\n  dub: true\n  staffelnGemessen: [1, 2]\n  checkedAt: '2026-12-26'\n")
/* Der erste Aufruf je Wurzel bestimmt die Uhr der Zählung: zwei Folgen sind am 11.10. erschienen, nicht dreizehn. */
assert.equal(restStaffelWartet(rest, { id: 7 }, 'disneyplus', new Date('2026-10-11T12:00:00Z')), true, 'vor der Frist wartet der Rest')
assert.equal(wartet(rest, { id: 7 }, 'disneyplus', { dubRanges: [{ from: 1, to: 2, dub: true }] }), true, 'dieselbe Uhr für beide Regeln')
assert.equal(restStaffelWartet(rest, { id: 7 }, 'disneyplus', new Date('2027-06-23T12:00:00Z')), true, 'Tag 179: wartet')
assert.equal(restStaffelWartet(rest, { id: 7 }, 'disneyplus', new Date('2027-06-24T12:00:00Z')), false, 'Tag 180: wieder offen')
assert.equal(restStaffelWartet(rest, { id: 7 }, 'netflix', new Date('2026-12-27T12:00:00Z')), false, 'nur bei dem Anbieter, der gemessen wurde')
assert.equal(restStaffelWartet(rest, { id: 8 }, 'disneyplus', new Date('2026-12-27T12:00:00Z')), false, 'ohne Durchgang bleibt offen, was offen ist')

const jetzt = new Date('2026-10-11T12:00:00Z')
const pruefe = (id, plattform = 'disneyplus', weg) => wartet(wurzel, { id }, plattform, weg, jetzt)

assert.equal(pruefe(1), true, 'laufend: 2 erschienen, 2 belegt — nichts zu prüfen')
assert.equal(pruefe(2), false, 'laufend: 2 erschienen, 1 belegt — offen')
assert.equal(pruefe(2, 'disneyplus', { dubRanges: [{ from: 2, to: 2, dub: true }] }), true, 'Bereiche am Weg zählen mit')
assert.equal(pruefe(3), false, 'ein Beleg ohne Folgenbereiche belegt keine Folge')
assert.equal(pruefe(4), true, 'noch keine Folge erschienen — nichts zu prüfen')
assert.equal(pruefe(5), false, 'fertig erschienen, unbelegt — offen')
assert.equal(pruefe(99), false, 'ohne Termindaten bleibt es wie bisher')
assert.equal(pruefe(1, 'netflix'), false, 'Termine eines anderen Anbieters zählen nicht')

assert.equal(brauchtUrteil({ dub: undefined, wartet: true }), false)
assert.equal(brauchtUrteil({ dub: undefined, wartet: false }), true)
assert.equal(brauchtUrteil({ dub: true, wartet: false }), false, 'mit Urteil nie offen')
console.log('offen-erschienen.test: grün')
