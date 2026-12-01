// Wache „Fracht ohne Fahrt“ (tools/zug-fracht.mjs, Prüfer A7, PR 5628): Grenze 2 h 30 min genau, eine Millisekunde darüber, weit darüber;
// Ankunft über die erste Elternlinie (Merge-Commit-PR mit alten Zweig-Commits, Nachzug, Reihenfolge); leer, kein Zweig, Lesefehler.
import assert from 'node:assert/strict'
import { FRACHT_GRENZE_MS, FRACHT_SEITE, frachtZeile, zugFrachtZeilen } from './zug-fracht.mjs'

const JETZT = Date.parse('2026-12-01T16:30:00Z')
const MIN = 60_000
const TAG = 24 * 60 * MIN
const sha = (n) => String(n).padStart(40, '0')
/** Commit `n` mit Eltern (Nummern); 0 und 99 sind Commits auf main, nie in der Liste. */
const c = (n, vorMs, eltern) => ({ sha: sha(n), parents: eltern.map((e) => ({ sha: sha(e) })), commit: { committer: { date: new Date(JETZT - vorMs).toISOString() } } })
/** Lineare Fracht auf main (Commit 0), ältester zuerst wie in der API. */
const vergleich = (alter) => ({ ahead_by: alter.length, commits: alter.map((vorMs, i) => c(i + 1, vorMs, [i])) })
const alarm = (z) => z.startsWith('ALARM ')

assert.equal(FRACHT_GRENZE_MS, 150 * MIN)
assert.equal(FRACHT_SEITE, 100)
// Schlechtester Normalfall: Fracht kommt kurz nach der 14-Uhr-Abfahrt, die 16-Uhr-Fahrt ist 16:30 auf main.
assert.equal(frachtZeile(vergleich([150 * MIN, 100 * MIN, 10 * MIN]), JETZT), 'Sammelzug-Fracht: 3 Commits, ältester seit 2026-12-01 14:00 UTC (2.5 h), unter 2 h 30 min')
assert.equal(alarm(frachtZeile(vergleich([149 * MIN]), JETZT)), false, '2:29 ruhig')
assert.equal(alarm(frachtZeile(vergleich([150 * MIN + 1]), JETZT)), true, '2:30 und eine Millisekunde: Alarm')
assert.equal(
  frachtZeile(vergleich([151 * MIN, 5 * MIN]), JETZT),
  'ALARM Sammelzug-Fracht ohne Fahrt: 2 Commits, ältester seit 2026-12-01 13:59 UTC (2.5 h); Takt, Fahrt-Läufe (zug-fahrt.yml) und Schalter prüfen',
)
assert.match(frachtZeile(vergleich([5 * 60 * MIN, 4 * MIN, 3 * MIN, 2 * MIN, 1 * MIN, 30_000, 0]), JETZT), /^ALARM Sammelzug-Fracht ohne Fahrt: 7 Commits, ältester seit 2026-12-01 11:30 UTC \(5\.0 h\)/)
// Die Zeit kommt vom ältesten Commit der Linie, nicht vom Kopf.
assert.equal(alarm(frachtZeile(vergleich([5 * 60 * MIN, 10 * MIN]), JETZT)), true, 'ältester Commit zählt')

// Merge-Commit-PR: Zweig-Commits von vor 5 und 4 Tagen, angekommen mit dem Merge vor 10 min (erste Elternlinie: nur der Merge).
const mergePr = { ahead_by: 3, commits: [c(1, 5 * TAG, [0]), c(2, 4 * TAG, [1]), c(3, 10 * MIN, [0, 2])] }
assert.equal(frachtZeile(mergePr, JETZT), 'Sammelzug-Fracht: 3 Commits, ältester seit 2026-12-01 16:20 UTC (0.2 h), unter 2 h 30 min')
// Andere Reihenfolge der Liste: dieselbe Zeile.
assert.equal(frachtZeile({ ahead_by: 3, commits: [...mergePr.commits].reverse() }, JETZT), frachtZeile(mergePr, JETZT))
assert.equal(frachtZeile({ ahead_by: 3, commits: [mergePr.commits[2], mergePr.commits[0], mergePr.commits[1]] }, JETZT), frachtZeile(mergePr, JETZT))
// Alte Fracht, danach Nachzug von main (Elternteil 99 auf main) vor 5 min: die Fracht zählt, nicht der Nachzug.
const nachzug = { ahead_by: 2, commits: [c(1, 5 * 60 * MIN, [0]), c(2, 5 * MIN, [1, 99])] }
assert.match(frachtZeile(nachzug, JETZT), /^ALARM Sammelzug-Fracht ohne Fahrt: 2 Commits, ältester seit 2026-12-01 11:30 UTC/)
assert.match(frachtZeile({ ahead_by: 2, commits: [...nachzug.commits].reverse() }, JETZT), /^ALARM Sammelzug-Fracht ohne Fahrt: 2 Commits, ältester seit 2026-12-01 11:30 UTC/)
// Merge-Commit-PR auf alter Fracht: die alte Fracht zählt.
const mergeAufAlt = { ahead_by: 3, commits: [c(1, 4 * 60 * MIN, [0]), c(2, 3 * TAG, [0]), c(3, 10 * MIN, [1, 2])] }
assert.match(frachtZeile(mergeAufAlt, JETZT), /^ALARM Sammelzug-Fracht ohne Fahrt: 3 Commits, ältester seit 2026-12-01 12:30 UTC \(4\.0 h\)/)

// Ohne Fracht oder ohne Zweig ruhig, auch wenn ein alter Commit mitkommt.
assert.equal(frachtZeile({ ahead_by: 0, commits: [c(1, 5 * 60 * MIN, [0])] }, JETZT), 'Sammelzug-Fracht: leer')
assert.equal(frachtZeile(null, JETZT), 'Sammelzug-Fracht: kein Zweig zug')
// Nicht lesbar: nie ruhig.
const lese = 'ALARM? Sammelzug-Fracht nicht lesbar: '
assert.equal(frachtZeile({}, JETZT), `${lese}ahead_by fehlt`)
assert.equal(frachtZeile({ ahead_by: '3' }, JETZT), `${lese}ahead_by fehlt`)
assert.equal(frachtZeile({ ahead_by: -1 }, JETZT), `${lese}ahead_by fehlt`)
assert.equal(frachtZeile({ ahead_by: 2 }, JETZT), `${lese}2 Commits voraus, 0 gelesen`)
// Mehr Fracht als eine Seite: die API liefert die ältesten 100, der Kopf fehlt.
assert.equal(frachtZeile({ ahead_by: 3, commits: vergleich([3 * MIN, 2 * MIN]).commits }, JETZT), `${lese}3 Commits voraus, 2 gelesen`)
assert.equal(frachtZeile({ ahead_by: 101, commits: vergleich(Array.from({ length: 100 }, (_, i) => (100 - i) * MIN)).commits }, JETZT), `${lese}101 Commits voraus, 100 gelesen`)
assert.equal(frachtZeile({ ahead_by: 2, commits: [c(1, 5 * MIN, [0]), c(2, 4 * MIN, [0])] }, JETZT), `${lese}kein eindeutiger Kopf unter 2 Commits`)
assert.equal(frachtZeile({ ahead_by: 2, commits: [c(1, 5 * MIN, [2]), c(2, 4 * MIN, [1])] }, JETZT), `${lese}kein eindeutiger Kopf unter 2 Commits`)
// Kreis in einer kaputten Antwort: endet trotzdem (Kopf 3 → 1 → 2 → 1 …).
assert.equal(typeof frachtZeile({ ahead_by: 3, commits: [c(1, 9 * MIN, [2]), c(2, 8 * MIN, [1]), c(3, 7 * MIN, [1])] }, JETZT), 'string')
assert.equal(frachtZeile({ ahead_by: 1, commits: [{ sha: sha(1), parents: [{ sha: sha(0) }], commit: { committer: { date: 'kaputt' } } }] }, JETZT), `${lese}Zeit des ältesten Commits fehlt`)
assert.equal(frachtZeile({ ahead_by: 1, commits: [{ sha: sha(1), parents: [{ sha: sha(0) }] }] }, JETZT), `${lese}Zeit des ältesten Commits fehlt`)

// Abruf: Pfad, 404 = kein Zweig, andere Fehler und kaputtes JSON = ALARM?.
const aufrufe = []
const ghMit = (antwort) => (...args) => {
  aufrufe.push(args.join(' '))
  if (antwort instanceof Error) throw antwort
  return antwort
}
const alt = vergleich([6 * 60 * MIN, 5 * 60 * MIN, 4 * 60 * MIN, 3 * 60 * MIN])
assert.deepEqual(zugFrachtZeilen(ghMit(JSON.stringify(alt)), 'o/r', JETZT), [frachtZeile(alt, JETZT)])
assert.equal(aufrufe[0], 'api repos/o/r/compare/main...zug?per_page=100')
assert.equal(alarm(zugFrachtZeilen(ghMit(JSON.stringify(alt)), 'o/r', JETZT)[0]), true)
// 404 im Wortlaut von gh (gemessen 01.12.2026: `gh: Not Found (HTTP 404)` auf stderr).
assert.deepEqual(zugFrachtZeilen(ghMit(Object.assign(new Error('Command failed: gh api …'), { stderr: 'gh: Not Found (HTTP 404)' })), 'o/r', JETZT), ['Sammelzug-Fracht: kein Zweig zug'])
assert.deepEqual(zugFrachtZeilen(ghMit(new Error('gh: Not Found (HTTP 404)')), 'o/r', JETZT), ['Sammelzug-Fracht: kein Zweig zug'])
assert.deepEqual(zugFrachtZeilen(ghMit(new Error('gh: Server Error (HTTP 500)\nzweite Zeile')), 'o/r', JETZT), [`${lese}gh: Server Error (HTTP 500)`])
assert.match(zugFrachtZeilen(ghMit('kein json'), 'o/r', JETZT)[0], /^ALARM\? Sammelzug-Fracht nicht lesbar: /)
console.log('zug-fracht: ok (Grenze 2:29/2:30/2:30+1 ms/2:31, 5 h, erste Elternlinie: Merge-Commit-PR, Nachzug, Reihenfolge; leer, kein Zweig, 10 Lesefehler, Abruf)')
