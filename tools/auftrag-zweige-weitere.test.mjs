// Test für auftrag-zweige-weitere.mjs und den Anschluss in auftrag-zweige-raeumen.mjs (gh-Attrappe, kein Netz).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { raeumen } from './auftrag-zweige-raeumen.mjs'
import { muster, weitereZweige, zaehleMuster } from './auftrag-zweige-weitere.mjs'

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const ZEILE = (...f) => f.join('\t')

/** Attrappe: Zweigliste und PR-Liste je nach Pfad; DELETE und Ref-Abfrage werden aufgezeichnet. */
function attrappe({ zweige, prs, fehlerPrs = false }) {
  const aufrufe = []
  const gh = async (args) => {
    aufrufe.push(args)
    const pfad = args.find((a) => a.startsWith('repos/')) ?? ''
    if (pfad.includes('/branches')) return { code: 0, out: zweige.map((z) => ZEILE(...z)).join('\n') }
    if (pfad.includes('/pulls')) return fehlerPrs ? { code: 1, out: 'HTTP 403' } : { code: 0, out: prs.map((p) => ZEILE(...p)).join('\n') }
    if (pfad.includes('matching-refs')) return { code: 0, out: '' }
    const commit = /git\/commits\/(\w+)$/.exec(pfad)
    if (commit) return commit[1] === 'kaputt' ? { code: 1, out: 'HTTP 404' } : { code: 0, out: ALTER[commit[1]] ?? '' }
    const ref = /git\/ref\/heads\/(\S+)$/.exec(pfad)
    if (ref) return { code: 0, out: JSON.stringify({ object: { sha: zweige.find((z) => z[0] === ref[1])[2] } }) }
    return { code: 0, out: '' }
  }
  return { gh, aufrufe }
}

const JETZT = () => Date.parse('2026-11-30T12:00:00Z')
const ALTER = { t1: '2026-11-29T11:59:00Z', t2: '2026-11-29T12:01:00Z' } // 24 h und 1 min her / 23 h 59 min her

const ZWEIGE = [
  ['prtext/alt-ohne-pr', 'false', 't1'], // ohne PR, 24 h: räumbar
  ['prtext/frisch-ohne-pr', 'false', 't2'], // ohne PR, keine 24 h: bleibt
  ['prtext/unlesbar', 'false', 'kaputt'], // Alter nicht lesbar: bleibt
  ['neu/ohne-pr-alt', 'false', 't1'], // ohne PR, alt, aber nicht prtext: bleibt
  ['daten/lauf', 'false', 'd1'], // Sammlerreservat mit geschlossenem PR: bleibt
  ['prtext/mit-offenem-pr', 'false', 't1'], // PR offen: bleibt
  ['main', 'true', 'm1'],
  ['zug', 'false', 'z1'],
  ['geschuetzt', 'true', 'g1'],
  ['prtext/a', 'false', 'a1'], // PR gemergt
  ['prtext/b', 'false', 'b1'], // PR geschlossen
  ['fix/offen', 'false', 'o1'], // offener PR
  ['fix/zweiter', 'false', 'w1'], // erster PR zu, zweiter offen
  ['neu/ohne-pr', 'false', 'n1'], // kein PR (auch frisch): bleibt
  ['fix/weiter', 'false', 'x2'], // nach dem PR weitergewandert: bleibt
  ['fork/zweig', 'false', 'f1'], // PR kommt aus einem Fork gleichen Namens: bleibt
  ['claude/auftrag-5', 'false', 'c1'], // gehört dem alten Urteil
]
const PRS = [
  ['daten/lauf', 'closed', 'd1', REPO, '2026-11-20T10:00:00Z'],
  ['prtext/mit-offenem-pr', 'open', 't1', REPO, ''],
  ['prtext/a', 'closed', 'a1', REPO, '2026-11-20T10:00:00Z'],
  ['prtext/b', 'closed', 'b1', REPO, ''],
  ['fix/offen', 'open', 'o1', REPO, ''],
  ['fix/zweiter', 'closed', 'w1', REPO, ''],
  ['fix/zweiter', 'open', 'w1', REPO, ''],
  ['fix/weiter', 'closed', 'x1', REPO, '2026-11-20T10:00:00Z'],
  ['fork/zweig', 'closed', 'f1', 'fremder/anime-kalender-de', '2026-11-20T10:00:00Z'],
  ['geschuetzt', 'closed', 'g1', REPO, '2026-11-20T10:00:00Z'],
  ['main', 'closed', 'm1', REPO, '2026-11-20T10:00:00Z'],
  ['zug', 'closed', 'z1', REPO, '2026-11-20T10:00:00Z'],
  ['claude/auftrag-5', 'closed', 'c1', REPO, ''],
]

test('Kandidaten: nur Zweige, deren PRs alle zu sind und deren Spitze der PR-Kopf ist', async () => {
  const { gh } = attrappe({ zweige: ZWEIGE, prs: PRS })
  assert.deepEqual(await weitereZweige(gh, REPO, JETZT), [
    { ref: 'refs/heads/prtext/alt-ohne-pr', sha: 't1', grund: 'prtext-ohne-pr' },
    { ref: 'refs/heads/prtext/a', sha: 'a1', grund: 'pr-gemergt' },
    { ref: 'refs/heads/prtext/b', sha: 'b1', grund: 'pr-geschlossen' },
  ])
})

test('Abruffehler bei den PRs bricht ab, statt mit leerer Liste zu räumen', async () => {
  const { gh } = attrappe({ zweige: ZWEIGE, prs: [], fehlerPrs: true })
  await assert.rejects(() => weitereZweige(gh, REPO, JETZT), /Abruf repos\/\S+\/pulls fehlgeschlagen/)
})

test('Muster: Zählung je Präfix, claude/auftrag zusammengefasst', () => {
  assert.equal(muster('prtext/x'), 'prtext/*')
  assert.equal(muster('claude/auftrag-12'), 'claude/auftrag-*')
  assert.equal(muster('einzel'), 'einzel')
  assert.deepEqual(zaehleMuster(['prtext/a', 'prtext/b', 'fix/c', 'claude/auftrag-1']), { 'prtext/*': 2, 'fix/*': 1, 'claude/auftrag-*': 1 })
})

test('raeumen mit weitere: Trockenlauf löscht nichts; scharf löscht nur die beiden Kandidaten', async () => {
  const trocken = attrappe({ zweige: ZWEIGE, prs: PRS })
  const t = await raeumen({ trocken: true, gh: trocken.gh, weitere: true, jetzt: JETZT })
  assert.deepEqual(t.zeilen, ['prtext/alt-ohne-pr (prtext-ohne-pr)', 'prtext/a (pr-gemergt)', 'prtext/b (pr-geschlossen)'])
  assert.equal(trocken.aufrufe.filter((a) => a.includes('DELETE')).length, 0)
  const scharf = attrappe({ zweige: ZWEIGE, prs: PRS })
  const s = await raeumen({ gh: scharf.gh, weitere: true, jetzt: JETZT })
  assert.deepEqual([s.geloescht, s.fehler], [3, 0])
  assert.deepEqual(scharf.aufrufe.filter((a) => a.includes('DELETE')).map((a) => a[3].replace(/^repos\/\S+?\/git\/refs\/heads\//, '')), ['prtext/alt-ohne-pr', 'prtext/a', 'prtext/b'])
})

test('raeumen ohne weitere ruft weder Zweige noch PRs ab (bisheriges Verhalten)', async () => {
  const { gh, aufrufe } = attrappe({ zweige: ZWEIGE, prs: PRS })
  await raeumen({ gh })
  assert.equal(aufrufe.some((a) => a.join(' ').includes('/branches') || a.join(' ').includes('/pulls')), false)
})
