// Wache „Fracht ohne Fahrt“ (tools/zug-fracht.mjs, Prüfer A7, PR 5628): Grenze 2 h 30 min genau, eine Millisekunde darüber, weit darüber; leer, kein Zweig, Lesefehler.
import assert from 'node:assert/strict'
import { FRACHT_GRENZE_MS, frachtZeile, zugFrachtZeilen } from './zug-fracht.mjs'

const JETZT = Date.parse('2026-12-01T16:30:00Z')
const MIN = 60_000
const vergleich = (ahead, vorMs) => ({ ahead_by: ahead, commits: vorMs === undefined ? [] : [{ commit: { committer: { date: new Date(JETZT - vorMs).toISOString() } } }] })
const alarm = (z) => z.startsWith('ALARM ')

assert.equal(FRACHT_GRENZE_MS, 150 * MIN)
// Schlechtester Normalfall: Fracht kommt kurz nach der 14-Uhr-Abfahrt, die 16-Uhr-Fahrt ist 16:30 auf main.
assert.equal(frachtZeile(vergleich(3, 150 * MIN), JETZT), 'Sammelzug-Fracht: 3 Commits, ältester seit 2026-12-01 14:00 UTC (2.5 h), unter 2 h 30 min')
assert.equal(alarm(frachtZeile(vergleich(1, 149 * MIN), JETZT)), false, '2:29 ruhig')
assert.equal(alarm(frachtZeile(vergleich(1, 150 * MIN + 1), JETZT)), true, '2:30 und eine Millisekunde: Alarm')
assert.equal(
  frachtZeile(vergleich(2, 151 * MIN), JETZT),
  'ALARM Sammelzug-Fracht ohne Fahrt: 2 Commits, ältester seit 2026-12-01 13:59 UTC (2.5 h); Takt, Fahrt-Läufe (zug-fahrt.yml) und Schalter prüfen',
)
assert.match(frachtZeile(vergleich(7, 5 * 60 * MIN), JETZT), /^ALARM Sammelzug-Fracht ohne Fahrt: 7 Commits, ältester seit 2026-12-01 11:30 UTC \(5\.0 h\)/)
// Die Zeit kommt vom ältesten (ersten) Commit, nicht vom neuesten.
const zwei = { ahead_by: 2, commits: [{ commit: { committer: { date: '2026-12-01T11:00:00Z' } } }, { commit: { committer: { date: '2026-12-01T16:20:00Z' } } }] }
assert.equal(alarm(frachtZeile(zwei, JETZT)), true, 'ältester Commit zählt')
// Ohne Fracht oder ohne Zweig ruhig, auch wenn ein alter Commit mitkommt.
assert.equal(frachtZeile(vergleich(0, 5 * 60 * MIN), JETZT), 'Sammelzug-Fracht: leer')
assert.equal(frachtZeile(null, JETZT), 'Sammelzug-Fracht: kein Zweig zug')
// Nicht lesbar: nie ruhig.
assert.equal(frachtZeile({}, JETZT), 'ALARM? Sammelzug-Fracht nicht lesbar: ahead_by fehlt')
assert.equal(frachtZeile({ ahead_by: '3' }, JETZT), 'ALARM? Sammelzug-Fracht nicht lesbar: ahead_by fehlt')
assert.equal(frachtZeile({ ahead_by: -1 }, JETZT), 'ALARM? Sammelzug-Fracht nicht lesbar: ahead_by fehlt')
assert.equal(frachtZeile(vergleich(2), JETZT), 'ALARM? Sammelzug-Fracht nicht lesbar: Zeit des ältesten Commits fehlt')
assert.equal(frachtZeile({ ahead_by: 1, commits: [{ commit: { committer: { date: 'kaputt' } } }] }, JETZT), 'ALARM? Sammelzug-Fracht nicht lesbar: Zeit des ältesten Commits fehlt')

// Abruf: Pfad, 404 = kein Zweig, andere Fehler und kaputtes JSON = ALARM?.
const aufrufe = []
const ghMit = (antwort) => (...args) => {
  aufrufe.push(args.join(' '))
  if (antwort instanceof Error) throw antwort
  return antwort
}
assert.deepEqual(zugFrachtZeilen(ghMit(JSON.stringify(vergleich(4, 6 * 60 * MIN))), 'o/r', JETZT), [frachtZeile(vergleich(4, 6 * 60 * MIN), JETZT)])
assert.equal(aufrufe[0], 'api repos/o/r/compare/main...zug?per_page=1')
assert.equal(alarm(zugFrachtZeilen(ghMit(JSON.stringify(vergleich(4, 6 * 60 * MIN))), 'o/r', JETZT)[0]), true)
assert.deepEqual(zugFrachtZeilen(ghMit(Object.assign(new Error('Command failed'), { stderr: 'gh: Not Found (HTTP 404)' })), 'o/r', JETZT), ['Sammelzug-Fracht: kein Zweig zug'])
assert.deepEqual(zugFrachtZeilen(ghMit(new Error('gh: Server Error (HTTP 500)\nzweite Zeile')), 'o/r', JETZT), ['ALARM? Sammelzug-Fracht nicht lesbar: gh: Server Error (HTTP 500)'])
assert.match(zugFrachtZeilen(ghMit('kein json'), 'o/r', JETZT)[0], /^ALARM\? Sammelzug-Fracht nicht lesbar: /)
console.log('zug-fracht: ok (Grenze 2:29/2:30/2:30+1 ms/2:31, 5 h, ältester Commit, leer, kein Zweig, 5 Lesefehler, Abruf)')
