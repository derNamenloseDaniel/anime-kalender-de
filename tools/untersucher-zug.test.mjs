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
import { fehlerSpur, traegtFix, offeneFixPrs, markerFuer, schluesselAusProtokoll, PR_FRIST_MS } from './untersucher-logik.mjs'

const tools = dirname(fileURLToPath(import.meta.url))
const ordner = mkdtempSync(join(tmpdir(), 'untersucher-zug-'))
const JETZT = Date.now() // uhr-echt: der Prüfling liest die Uhr selbst, alle Alter sind relativ zu PR_FRIST_MS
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
  assert.deepEqual(fehlerSpur(BAU), { zeile: ZEILE, testdatei: '', mitDatei: false })
  assert.deepEqual(fehlerSpur(testLauf('Zahl stimmt nicht')), { zeile: 'Zahl stimmt nicht', testdatei: 'pipeline/check-invarianten.ts', mitDatei: true })
  assert.deepEqual(fehlerSpur(kopf('alles ruhig')), { zeile: '', testdatei: '', mitDatei: true })
  assert.equal(fehlerSpur(kopf('AssertionError: Zahl stimmt nicht')).zeile, '', 'Meldung ohne Testdatei im Protokoll ist keine Spur')
  const standard = [
    'Expected values to be strictly equal:', 'Expected values to be strictly deep-equal:', 'Expected values to be loosely deep-equal:',
    'Expected "actual" to be strictly unequal to:', 'The expression evaluated to a falsy value:', 'The input did not match the regular expression /a/. Input:',
    'The input was expected to not match the regular expression /a/. Input:', 'Input A expected to strictly equal input B:', 'No value argument passed to `assert.ok()`',
    'Missing expected exception.', 'Got unwanted rejection.', 'ifError got unwanted exception: x', 'Values have same structure but are not reference-equal:',
    'Values identical but not reference-equal:', 'Failed', 'false == true', '1 !== 2',
  ]
  for (const text of standard) assert.equal(fehlerSpur(testLauf(text)).zeile, '', `Standardtext: ${text}`)
  for (const text of ['Failed to read: Bestand fehlt', 'Zeile 3: a == b erwartet']) assert.equal(fehlerSpur(testLauf(text)).zeile, text, 'eigene Meldung bleibt')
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
  const eigene = { zeile: `${kurz}x`, testdatei: 'tools/a.test.mjs', mitDatei: true }
  assert.equal(traegtFix({ body: `${kurz}x` }, eigene), false, 'Meldung eines Tests zählt auch lang nur mit der Testdatei')
  assert.equal(traegtFix({ body: `${kurz}x in tools/a.test.mjs` }, eigene), true)
  const offene = [
    { number: 1, body: TEXT_7990, createdAt: vor(PR_FRIST_MS + 60000) },
    { number: 2, body: TEXT_7990, createdAt: vor(1000) },
    { number: 3, body: 'fremd', createdAt: vor(1000) },
  ]
  assert.deepEqual(offeneFixPrs(offene, spur, JETZT), [2], 'liegengeblieben und fremd halten nicht auf')

  // (2) Ablauf gegen die Attrappe.
  let nr = 0
  function vorab({ protokoll = BAU, issues = [], prs = [], zugPrs = [], zugShas = [], vergleichScheitert = false, offeneScheitern = false }) {
    nr++
    const datei = (n) => join(ordner, `${n}-${nr}`)
    writeFileSync(datei('lauf'), protokoll)
    writeFileSync(datei('antworten'), JSON.stringify({ lauf: '777', protokollDatei: datei('lauf'), issueNr: 500, neuesIssue: 4711, issues, issueAnsicht: { body: '', comments: [] }, prs, zugPrs, zugShas, vergleichScheitert, offeneScheitern }))
    writeFileSync(datei('gh'), '')
    writeFileSync(datei('out'), '')
    const env = { ...process.env, GH_BIN: `${process.execPath}|${join(tools, 'untersucher-gh-attrappe.mjs')}`, ATTRAPPE_ANTWORTEN: datei('antworten'), ATTRAPPE_PROTOKOLL: datei('gh'), GITHUB_OUTPUT: datei('out'), GITHUB_REPOSITORY: 'derNamenloseDaniel/anime-kalender-de' }
    const r = spawnSync(process.execPath, [join(tools, 'untersucher-vorab.mjs'), '777'], { encoding: 'utf8', env, timeout: 30000 })
    assert.equal(r.status, 0, r.stderr)
    const gh = readFileSync(datei('gh'), 'utf8').trim()
    assert.ok(vergleichScheitert || offeneScheitern || !gh.includes('FALSCH'), `Attrappe meldet falschen Aufruf: ${gh}`)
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

  const g2 = vorab({ prs: [offenPr(2, TEXT_7990, 1000)], zugPrs: [fremd, fix], vergleichScheitert: true })
  assert.equal(g2.aus.claude, 'nein', 'scheitert der Vergleich, zählt der offene PR trotzdem')
  assert.match(g2.aus.grund, /unterwegs, PR #2 \(offen\)/)
  const g3 = vorab({ zugPrs: [fremd, fix], zugShas: ['ccc'], offeneScheitern: true })
  assert.equal(g3.aus.claude, 'nein', 'scheitert die Liste der offenen PRs, zählt der Zug trotzdem')
  assert.match(g3.text, /::warning::Suche nach einem Fix in offenen PRs gescheitert/)

  // (3) Gescheiterter Test ohne Schlüssel: gleiche Regel, kein Issue, Meldung am PR.
  const meldung = 'Dezember vor dem Saisonjahr ist kein Fund'
  const h = vorab({ protokoll: testLauf(meldung), zugPrs: [fremd, gemergt(7990, `An der Basis rot, pipeline/check-invarianten.ts: ${meldung}`, 'ccc')], zugShas: ['ccc'] })
  assert.equal(h.aus.claude, 'nein')
  assert.equal(h.gh, 'VERGLEICH\nKOMMENTAR pr 7990')
  const i = vorab({ protokoll: testLauf(meldung), zugPrs: [gemergt(7990, 'ändert pipeline/check-invarianten.ts', 'ccc')], zugShas: ['ccc'] })
  assert.equal(i.aus.claude, 'ja', 'die Testdatei allein reicht nicht')
  assert.equal(i.gh, '')
  const standardText = 'Expected values to be strictly equal:'
  const j = vorab({ protokoll: testLauf(standardText), zugPrs: [gemergt(7990, `An der Basis rot, pipeline/check-invarianten.ts: AssertionError: ${standardText}`, 'ccc')], zugShas: ['ccc'] })
  assert.equal(j.aus.claude, 'ja', 'ein Standardtext im fremden PR trifft nicht')
  assert.equal(j.gh, '')
  console.log(`untersucher-zug.test: ${nr} Läufe grün`)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
