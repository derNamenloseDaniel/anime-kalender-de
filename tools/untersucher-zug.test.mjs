/**
 * Der Untersucher baut keinen zweiten Fix, wenn derselbe Fehler schon im Sammelzug behoben ist (24.12.2026: PR 7994
 * gegen main, sechs Minuten nachdem PR 7990 auf `zug` gemergt war). Geprüft: Fehlerspur und Treffer-Regel als reine
 * Funktionen, `untersucher-vorab.mjs` gegen die gh-Attrappe. Fehler hieße: doppelter Fix oder stiller Verzicht.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as logik from './untersucher-logik.mjs'

const { fehlerSpur, traegtFix, offeneFixPrs, markerFuer, schluesselAusProtokoll, PR_FRIST_MS } = logik
const tools = dirname(fileURLToPath(import.meta.url))
const ordner = mkdtempSync(join(tmpdir(), 'untersucher-zug-'))
const JETZT = Date.now() // der Prüfling liest die Uhr selbst; alle Alter sind relativ zu PR_FRIST_MS
const vor = (ms) => new Date(JETZT - ms).toISOString()
const kopf = (z) => `bauen\tUNKNOWN STEP\t2026-12-24T05:02:54.4921667Z ${z}\n`

// Die Zeile aus Lauf 51511584578 und der Satz, mit dem PR 7990 sie zitiert.
const ZEILE = '"auto-202282-disneyplus": deutsch 2026-12-23, Japan erst 2027'
const BAU = kopf(`  ✖ ${ZEILE}`) + kopf('##[error]Process completed with exit code 1.')
const TEXT_7990 = `Seit dem Tagesfund bricht der Datensatzbau ab:\n\n\`${ZEILE}\`\n\n## Ursache`
// Ein gescheiterter Test: keine Ursachenzeile für den Schlüssel, aber Meldung und Stelle im Stapel.
const testLauf = (meldung) =>
  kopf(`AssertionError [ERR_ASSERTION]: ${meldung}`) +
  kopf('    at file:///home/runner/work/x/x/node_modules/y/check-fremd.ts:1:1') +
  kopf('    at file:///home/runner/work/x/x/pipeline/check-invarianten.ts:88:10') +
  kopf('##[error]Process completed with exit code 1.')

try {
  // (1) Fehlerspur und Treffer-Regel.
  assert.deepEqual(fehlerSpur(BAU), { zeile: ZEILE, testdatei: '' })
  assert.deepEqual(fehlerSpur(testLauf('Zahl stimmt nicht')), { zeile: 'Zahl stimmt nicht', testdatei: 'pipeline/check-invarianten.ts' })
  assert.deepEqual(fehlerSpur(kopf('alles ruhig')), { zeile: '', testdatei: '' })
  const spur = { zeile: ZEILE, testdatei: '' }
  assert.equal(traegtFix({ body: TEXT_7990 }, spur), true)
  assert.equal(traegtFix({ body: TEXT_7990.replaceAll(' ', '\n') }, spur), true, 'Umbruch im PR-Text ändert nichts')
  assert.equal(traegtFix({ title: `fix(bau): ${ZEILE}`, body: 'anderes' }, spur), false, 'der Titel zählt nie')
  assert.equal(traegtFix({ body: TEXT_7990.replace('2026-12-23', '2026-12-24') }, spur), false, 'andere Zahl, anderer Fehler')
  assert.equal(traegtFix({ body: null }, spur), false)
  assert.equal(traegtFix({ body: TEXT_7990 }, { zeile: '', testdatei: '' }), false, 'ohne Zeile trifft nichts')
  assert.equal(traegtFix({ body: 'tools/a.test.mjs' }, { zeile: '', testdatei: 'tools/a.test.mjs' }), false, 'ohne Zeile trifft auch die Testdatei nicht')
  assert.equal(traegtFix({ body: ZEILE.replace('auto-202282-disneyplus', '`auto-202282-disneyplus`') }, spur), true, 'Backticks mitten im Zitat zählen nicht')
  const kurz = 'k'.repeat(24)
  assert.equal(traegtFix({ body: kurz }, { zeile: kurz, testdatei: '' }), false, '24 Zeichen allein sind zu allgemein')
  assert.equal(traegtFix({ body: `${kurz}x` }, { zeile: `${kurz}x`, testdatei: '' }), true, '25 Zeichen genügen')
  assert.equal(traegtFix({ body: kurz }, { zeile: kurz, testdatei: 'tools/a.test.mjs' }), false, 'kurz und Testdatei fehlt im Text')
  assert.equal(traegtFix({ body: `${kurz} in \`tools/a.test.mjs\`` }, { zeile: kurz, testdatei: 'tools/a.test.mjs' }), true, 'kurz, aber mit Testdatei')
  assert.equal(traegtFix({ body: 'tools/a.test.mjs' }, { zeile: kurz, testdatei: 'tools/a.test.mjs' }), false, 'die Testdatei allein reicht nicht')
  const offene = [
    { number: 1, body: TEXT_7990, createdAt: vor(PR_FRIST_MS + 60000) },
    { number: 2, body: TEXT_7990, createdAt: vor(1000) },
    { number: 3, body: 'fremd', createdAt: vor(1000) },
  ]
  assert.deepEqual(offeneFixPrs(offene, spur, JETZT), [2], 'liegengeblieben und fremd halten nicht auf')

  // (2) Ablauf gegen die Attrappe.
  let nr = 0
  function vorab({ protokoll = BAU, issues = [], prs = [], zugPrs = [], zugShas = [], vergleichScheitert = false }) {
    nr++
    const datei = (n) => join(ordner, `${n}-${nr}`)
    writeFileSync(datei('lauf'), protokoll)
    writeFileSync(datei('antworten'), JSON.stringify({ lauf: '777', protokollDatei: datei('lauf'), issueNr: 500, neuesIssue: 4711, issues, issueAnsicht: { body: '', comments: [] }, prs, zugPrs, zugShas, vergleichScheitert }))
    writeFileSync(datei('gh'), '')
    writeFileSync(datei('out'), '')
    const env = { ...process.env, GH_BIN: `${process.execPath}|${join(tools, 'untersucher-gh-attrappe.mjs')}`, ATTRAPPE_ANTWORTEN: datei('antworten'), ATTRAPPE_PROTOKOLL: datei('gh'), GITHUB_OUTPUT: datei('out'), GITHUB_REPOSITORY: 'derNamenloseDaniel/anime-kalender-de' }
    const r = spawnSync(process.execPath, [join(tools, 'untersucher-vorab.mjs'), '777'], { encoding: 'utf8', env, timeout: 30000 })
    assert.equal(r.status, 0, r.stderr)
    const gh = readFileSync(datei('gh'), 'utf8').trim()
    assert.ok(vergleichScheitert || !gh.includes('FALSCH'), `Attrappe meldet falschen Aufruf: ${gh}`)
    const aus = Object.fromEntries(readFileSync(datei('out'), 'utf8').split('\n').filter(Boolean).map((z) => [z.slice(0, z.indexOf('=')), z.slice(z.indexOf('=') + 1)]))
    return { aus, gh, text: r.stdout }
  }
  const gemergt = (number, body, oid, title = 'x') => ({ number, title, body, mergeCommit: { oid } })
  const fremd = gemergt(7980, 'anderes', 'aaa')
  const aufMain = gemergt(7981, TEXT_7990, 'bbb')
  const fix = gemergt(7990, TEXT_7990, 'ccc')
  const nurTitel = gemergt(7992, 'anderes', 'ddd', `fix(bau): ${ZEILE}`)

  const a = vorab({ zugPrs: [fremd, aufMain, fix, nurTitel], zugShas: ['aaa', 'ccc', 'ddd'] })
  assert.equal(a.aus.claude, 'nein', 'Fix liegt im Zug: kein Untersucher')
  assert.equal(a.aus.grund, 'Kein Untersucher: der Fix ist schon unterwegs, PR #7990 (auf zug gemergt, noch nicht auf main) zitiert die Fehlerzeile.')
  assert.equal(a.aus.issue, '4711', 'der Verzicht steht in einem Issue')
  assert.match(a.gh, /^VERGLEICH\nANGELEGT Bestandsbau rot: .*\nKOMMENTAR pr 7990$/)

  const b = vorab({ zugPrs: [fremd, nurTitel], zugShas: ['aaa', 'ddd'] })
  assert.equal(b.aus.claude, 'ja', 'ein ähnlicher Titel reicht nicht')
  assert.ok(!b.gh.includes('VERGLEICH'), 'ohne passenden Text kein Vergleichsabruf')

  const c = vorab({ zugPrs: [fremd, aufMain], zugShas: ['aaa', 'ccc'] })
  assert.equal(c.aus.claude, 'ja', 'der zitierende PR liegt schon auf main: der Fehler ist neu')
  assert.equal(c.aus.grund, undefined)

  const offenPr = (number, body, alter) => ({ number, title: 't', body, createdAt: vor(alter) })
  const d = vorab({ prs: [offenPr(1, 'fremd', 1000), offenPr(2, TEXT_7990, 1000)] })
  assert.equal(d.aus.claude, 'nein', 'auch ohne Issue-Bezug: offener PR mit der Fehlerzeile')
  assert.match(d.aus.grund, /PR #2 \(offen\)/)
  const e = vorab({ prs: [offenPr(1, 'fremd', 1000), offenPr(2, TEXT_7990, PR_FRIST_MS + 60000)] })
  assert.equal(e.aus.claude, 'ja', 'liegengebliebener PR hält nicht auf')

  const schluessel = schluesselAusProtokoll(BAU).schluessel
  const f = vorab({ issues: [{ number: 500, body: markerFuer(schluessel) }], zugPrs: [fremd, fix], zugShas: ['ccc'] })
  assert.equal(f.aus.claude, 'nein')
  assert.equal(f.aus.issue, '500')
  assert.equal(f.gh, 'KOMMENTAR issue 500\nVERGLEICH\nKOMMENTAR issue 500\nKOMMENTAR pr 7990', 'Lauf-Link und Grund im Issue, Grund am PR')

  const g = vorab({ zugPrs: [fremd, fix], vergleichScheitert: true })
  assert.equal(g.aus.claude, 'ja', 'scheitert die Suche, arbeitet der Untersucher')
  assert.match(g.text, /::warning::Suche nach einem Fix im Zug gescheitert/)

  // (3) Gescheiterter Test ohne Schlüssel: gleiche Regel, kein Issue, Meldung am PR.
  const meldung = 'Dezember vor dem Saisonjahr ist kein Fund'
  const h = vorab({ protokoll: testLauf(meldung), zugPrs: [fremd, gemergt(7990, `An der Basis rot: ${meldung}`, 'ccc')], zugShas: ['ccc'] })
  assert.equal(h.aus.claude, 'nein')
  assert.equal(h.gh, 'VERGLEICH\nKOMMENTAR pr 7990')
  const i = vorab({ protokoll: testLauf(meldung), zugPrs: [gemergt(7990, 'ändert pipeline/check-invarianten.ts', 'ccc')], zugShas: ['ccc'] })
  assert.equal(i.aus.claude, 'ja', 'die Testdatei allein reicht nicht')
  assert.equal(i.gh, '')
  console.log(`untersucher-zug.test: ${nr} Läufe grün`)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
