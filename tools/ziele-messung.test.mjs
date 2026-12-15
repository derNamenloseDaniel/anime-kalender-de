/** Test für tools/ziele-messung.mjs: Rechenwege an kleinen Fixtures, ohne Netz und ohne git. */
import assert from 'node:assert/strict'
import { autonomie, deployEnde, ersterLauf, fehlerfrei, holePrs, median, schnellLive, urteilVon, volleDaten, wochenanfang, zeilen, zeitraum } from './ziele-messung.mjs'

const z = zeitraum({ von: '2026-12-06T23:00:00Z', bis: '2026-12-13T23:00:00Z' })
const innen = '2026-12-08T10:00:00Z'
const pr = (n, o = {}) => ({ number: n, baseRefName: 'zug', headRefName: `x/${n}`, mergedAt: innen, author: { login: 'daniel' }, mergedBy: { login: 'daniel' }, labels: { nodes: [] }, comments: { nodes: [] }, ...o })
const review = (u, t = '2026-12-08T11:00:00Z') => ({ author: { login: 'github-actions' }, createdAt: t, body: `**Prüfer-Review** für abc123456 - Urteil: **${u}**\n\nProtokoll` })

// Woche: KW 50/2026 beginnt Mo 07.12. 00:00 Berlin = 06.12. 23:00Z (Winterzeit); KW 31 liegt in der Sommerzeit.
assert.equal(wochenanfang(2026, 50).toISOString(), '2026-12-06T23:00:00.000Z')
assert.equal(wochenanfang(2026, 51).toISOString(), '2026-12-13T23:00:00.000Z')
assert.equal(wochenanfang(2026, 31).toISOString(), '2026-07-26T22:00:00.000Z')
assert.deepEqual(zeitraum({ kw: '50', jahr: 2026 }), z)
assert.throws(() => zeitraum({}), /Zeitraum fehlt/)

assert.equal(median([]), null)
assert.equal(median([5, 1, 3]), 3)
assert.equal(median([1, 2, 3, 10]), 2.5)

// Autonomie: Daten-App als Mergender oder Label zählt; Daten-App-Autor fällt in der zweiten Zahl heraus; außerhalb des Zeitraums zählt nicht.
const prs = [
  pr(1, { author: { login: 'anime-kalender-daten' }, mergedBy: { login: 'anime-kalender-daten' } }),
  pr(2, { mergedBy: { login: 'anime-kalender-daten' } }),
  pr(3, { labels: { nodes: [{ name: 'nacht-merger' }] } }),
  pr(4),
  pr(5, { mergedAt: '2026-12-14T00:00:00Z', mergedBy: { login: 'anime-kalender-daten' } }),
  pr(6, { mergedAt: '2026-12-06T22:59:59Z' }),
]
const a = autonomie(prs, z)
assert.deepEqual([a.autonom, a.gesamt, a.prozent], [3, 4, 75])
assert.deepEqual([a.ohneDatenAppAutonom, a.ohneDatenAppGesamt, a.ohneDatenAppProzent], [2, 3, 66.7])
assert.equal(autonomie([], z).prozent, null, 'leere Menge: kein Prozentwert statt NaN')

// Urteil: ok-Varianten zählen als ok, fremde Autoren und andere Kommentare sind keine Reviews.
assert.equal(urteilVon(review('ok')), 'ok')
assert.equal(urteilVon(review('ok, Checks rot: x')), 'ok')
assert.equal(urteilVon(review('aendern, Auflagen offen: Dirigent entscheidet')), 'aendern')
assert.equal(urteilVon(review('nicht beurteilt, Kette lief noch')), 'andere')
assert.equal(urteilVon({ ...review('ok'), author: { login: 'daniel' } }), null)
assert.equal(urteilVon({ author: { login: 'github-actions[bot]' }, body: 'anderer Text' }), null)
assert.equal(urteilVon({ ...review('ok'), author: { login: 'github-actions[bot]' } }), 'ok', 'REST-Schreibweise des Bots')

// Fehlerfrei: erstes ok/aendern entscheidet (zeitlich), „nicht beurteilt“ davor zählt nicht, Daten-App-PRs und PRs ohne Review bleiben draußen.
const f = fehlerfrei([
  pr(10, { comments: { nodes: [review('aendern', '2026-12-08T11:00:00Z'), review('ok', '2026-12-08T12:00:00Z')] } }),
  pr(11, { comments: { nodes: [review('ok, Checks grün', '2026-12-08T12:00:00Z'), review('aendern', '2026-12-08T13:00:00Z')] } }),
  pr(12, { comments: { nodes: [review('nicht beurteilt, Kette lief noch', '2026-12-08T11:00:00Z'), review('ok', '2026-12-08T12:00:00Z')] } }),
  pr(13, { comments: { nodes: [review('nicht beurteilt, Basis offen')] } }),
  pr(14),
  pr(15, { author: { login: 'anime-kalender-daten' }, comments: { nodes: [review('aendern')] } }),
  pr(16, { comments: { nodes: [review('aendern', '2026-12-08T13:00:00Z'), review('ok', '2026-12-08T12:00:00Z')] } }),
], z)
assert.deepEqual([f.ok, f.urteilt, f.mitReview, f.ohneDatenApp, f.prozent], [3, 4, 5, 6, 75], 'Kommentare nach Zeit sortiert, nicht nach Listenreihenfolge')

// Schnell live: Fahrten F1, F2 auf main; Code-PRs 20 und 21 auf zug.
const fahrt = (n, t, oid) => pr(n, { baseRefName: 'main', headRefName: `zug-fahrt-${n}`, mergedAt: t, mergeCommit: { oid }, author: { login: 'github-actions' }, mergedBy: { login: 'anime-kalender-daten' } })
const lauf = (id, t, sha) => ({ id, created_at: t, head_sha: sha })
const graph = { sq20: ['f1', 'f2'], sq21: ['f2'], sq22: [] } // Squash-Commit -> Fahrt-Commits, die ihn enthalten
const quelle = {
  laeufe: [lauf(1, '2026-12-08T12:00:03Z', 'f1'), lauf(2, '2026-12-08T11:00:00Z', 'f0'), lauf(3, '2026-12-09T12:00:02Z', 'f2'), lauf(4, '2026-12-08T12:01:00Z', 'f2')],
  enthaelt: (alt, neu) => alt === neu || (graph[alt] ?? []).includes(neu) || (alt === 'f1' && neu === 'f2'),
  squashVon: (n) => ({ 20: 'sq20', 21: 'sq21', 22: 'sq22' })[n],
  jobsVon: (l) => ({
    1: [{ name: 'build', conclusion: 'success', completed_at: '2026-12-08T12:01:00Z' }, { name: 'deploy_hart', conclusion: 'success', completed_at: '2026-12-08T12:02:00Z' }],
    4: [{ name: 'deploy_schlank', conclusion: 'success', completed_at: '2026-12-08T12:03:00Z' }],
    3: [{ name: 'deploy_hart', conclusion: 'failure', completed_at: '2026-12-09T12:05:00Z' }],
  })[l.id],
}
const s = schnellLive([
  fahrt(30, '2026-12-08T12:00:00Z', 'f1'),
  fahrt(31, '2026-12-09T12:00:00Z', 'f2'),
  pr(20, { mergedAt: '2026-12-08T10:00:00Z' }),
  pr(21, { mergedAt: '2026-12-08T10:30:00Z' }),
  pr(22, { mergedAt: '2026-12-08T10:40:00Z' }),
  pr(23, { mergedAt: '2026-12-08T10:50:00Z' }),
  pr(24, { mergedAt: '2026-12-08T10:50:00Z', author: { login: 'anime-kalender-daten' } }),
], z, quelle)
assert.equal(s.fahrten, 2)
assert.deepEqual(s.a, { medianMin: 2, n: 1 }, 'Fahrt 31: Lauf 3 hat roten Deploy-Job, Fahrt zählt nicht')
assert.deepEqual(s.b, { medianMin: 122, n: 1, codePrs: 4 }, 'PR 20 live mit Fahrt 30 (10:00 bis 12:02); 21 braucht Fahrt 31 ohne Ende; 22/23 ohne Squash; Daten-App-PR kein Code-PR')

// Lauf-Auswahl: früherer Lauf (vor dem Merge) und Läufe ohne den Merge-Commit zählen nicht.
assert.equal(ersterLauf(quelle.laeufe, '2026-12-08T12:00:00Z', 'f1', quelle.enthaelt).id, 1)
assert.equal(ersterLauf(quelle.laeufe, '2026-12-08T12:00:00Z', 'f9', quelle.enthaelt), undefined)
assert.equal(deployEnde([{ name: 'deploy_hart', conclusion: 'skipped', completed_at: 'x' }]), null)
assert.equal(deployEnde([{ name: 'deploy_hart', conclusion: 'success', completed_at: '2026-12-08T12:05:00Z' }, { name: 'deploy_schlank', conclusion: 'success', completed_at: '2026-12-08T12:02:00Z' }]), '2026-12-08T12:02:00Z', 'zwei erfolgreiche Jobs: das frühere Ende')

// Zeitraumgrenzen: Beginn zählt, Ende nicht (halboffen).
assert.equal(autonomie([pr(40, { mergedAt: '2026-12-06T23:00:00Z' })], z).gesamt, 1)
assert.equal(autonomie([pr(41, { mergedAt: '2026-12-13T23:00:00Z' })], z).gesamt, 0)

// Volle Daten mit den Sollwerten vom 15.12.2026.
const d = volleDaten({ gesamt: 2932, ohneWeg: 1018, offen: 14 })
assert.deepEqual([d.mitWeg, d.wegProzent, d.mitWegOderGrund, d.grundProzent], [1914, 65.3, 2918, 99.5])

// Ausgabe: eine Zeile je Ziel.
const zl = zeilen({ daten: d, autonomie: a, fehlerfrei: f, schnell: s })
assert.equal(zl.length, 4)
assert.match(zl[0], /^Volle Daten: gesamt 2932, ohne Weg 1018 \(offen 14\), Weg 1914 \(65,3 %\), mit Weg oder Grund 2918 \(99,5 %\)$/)
assert.match(zl[1], /^Autonomie: 3\/4 = 75 %; ohne Daten-App-PRs 2\/3 = 66,7 %$/)
assert.match(zl[3], /Median 2 min \(n 1 von 2 Fahrten\).*Median 122 min \(n 1 von 4\)/)

// Seitenabruf: hört auf, sobald eine Seite vor dem Zeitraum endet; blättert sonst mit dem Cursor weiter.
const seiten = [
  { nodes: [{ number: 1, updatedAt: '2026-12-10T00:00:00Z' }], pageInfo: { hasNextPage: true, endCursor: 'c1' } },
  { nodes: [{ number: 2, updatedAt: '2026-12-01T00:00:00Z' }], pageInfo: { hasNextPage: true, endCursor: 'c2' } },
  { nodes: [{ number: 3, updatedAt: '2026-11-01T00:00:00Z' }], pageInfo: { hasNextPage: false, endCursor: null } },
]
const aufrufe = []
const alle = holePrs(z.von, (...args) => {
  aufrufe.push(args)
  return JSON.stringify({ data: { repository: { pullRequests: seiten[aufrufe.length - 1] } } })
})
assert.deepEqual(alle.map((p) => p.number), [1, 2])
assert.equal(aufrufe.length, 2)
assert.ok(aufrufe[1].includes('nach=c1') && !aufrufe[0].some((x) => String(x).startsWith('nach=')))
console.log('ziele-messung.test: ok')
