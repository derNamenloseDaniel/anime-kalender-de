/** Test für `tools/nacht-stillstand.mjs` mit Fixtures und injiziertem gh (kein Netz, feste Uhr). */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { legeGhAttrappe } from './gh-attrappe.mjs'

// gh-Attrappe vor dem Import: sie kennt nur die erste Ereignisseite (leer). Auch ein versehentlich startendes Hauptmodul erreicht so nie das Netz.
const REPO = 'derNamenloseDaniel/anime-kalender-de'
const ORDNER = mkdtempSync(join(tmpdir(), 'nacht-stillstand-'))
writeFileSync(join(ORDNER, 'leer.json'), '[]')
const GH_ENV = { ...legeGhAttrappe(ORDNER, { befehl: `api repos/${REPO}/issues/4420/events?per_page=100&page=1`, antwortDatei: join(ORDNER, 'leer.json') }), GITHUB_REPOSITORY: REPO }
Object.assign(process.env, GH_ENV)
const {
  ausfuehren, fensterAusEreignissen, fensterWaehlen, istWorkflowPr, lueckenBerechnen, nachtAuswerten, nachtName, optionenLesen, tabelleFormatieren, zeileFormatieren,
} = await import('./nacht-stillstand.mjs')

const t = (iso) => Date.parse(iso)
const min = (n) => n * 60_000
const label = (event, created_at, name = 'orchester-aktiv') => ({ event, created_at, label: { name } })
const kommentar = (created_at, login = 'derNamenloseDaniel', body = 'Arbeit') => ({ created_at, user: { login }, body })
const pr = (number, created_at, extra = {}) => ({ number, created_at, updated_at: created_at, merged_at: null, head: { ref: `feat/x-${number}` }, title: `PR ${number}`, ...extra })

// Fixture: Nacht 1 abgeschlossen (07./08.12., 22:00–10:00 UTC), Nacht 2 offen ab 08.12. 22:00 UTC; jetzt = 09.12. 01:00 UTC.
const JETZT = t('2026-12-09T01:00:00Z')
const EREIGNISSE = [
  label('labeled', '2026-12-07T22:00:00Z'),
  label('labeled', '2026-12-07T23:00:00Z', 'anderes-label'),
  label('unlabeled', '2026-12-08T02:00:00Z', 'anderes-label'), // fremdes Label beendet das Fenster nicht
  label('unlabeled', '2026-12-08T10:00:00Z'),
  label('unlabeled', '2026-12-08T12:00:00Z'), // ohne offenes Fenster: zählt nicht
  { event: 'commented', created_at: '2026-12-08T20:00:00Z' },
  label('labeled', '2026-12-08T22:00:00Z'),
  label('labeled', '2026-12-08T23:30:00Z'), // doppelt: Fenster bleibt beim ersten Beginn
]
const KOMMENTARE = [
  kommentar('2026-12-07T22:10:00Z'),
  kommentar('2026-12-08T00:30:00Z', 'anime-kalender-daten[bot]'),
  kommentar('2026-12-08T05:00:00Z', 'derNamenloseDaniel', '## Nachtbericht (Entwurf)'), // gleiche Zeit wie Commit 907: nur das Orchester-Ende hängt daran
  kommentar('2026-12-08T09:00:00Z', 'derNamenloseDaniel', '## Nachtbericht 08.12.2026\n\nText'),
  kommentar('2026-12-08T22:29:00Z'),
]
const PRS = [
  pr(901, '2026-12-07T22:40:00Z', { merged_at: '2026-12-08T11:00:00Z', updated_at: '2026-12-08T11:00:00Z' }),
  pr(902, '2026-12-08T00:40:00Z', { head: { ref: 'daten/123-sendezeiten' }, merged_at: '2026-12-08T00:41:00Z' }),
  pr(903, '2026-12-08T00:50:00Z', { head: { ref: 'zug-fahrt' } }),
  pr(904, '2026-12-08T01:00:00Z', { head: { ref: 'fahrt-sonder' } }),
  pr(905, '2026-12-08T01:10:00Z', { title: 'chore(data): Sendezeiten gesammelt' }),
  pr(906, '2026-12-08T02:00:00Z', { merged_at: '2026-12-08T08:00:00Z', updated_at: '2026-12-08T08:00:00Z' }),
  pr(907, '2026-12-07T12:00:00Z', { merged_at: '2026-12-08T03:00:00Z', updated_at: '2026-12-08T03:00:00Z' }),
  pr(908, '2026-12-08T15:00:00Z', { updated_at: '2026-12-08T16:00:00Z' }), // zwischen den Fenstern: kein Ereignis, Commits nur für Nacht 2 nötig
  pr(910, '2026-12-08T10:00:00Z'), // Grenze: genau am Fensterende eröffnet zählt
  pr(911, '2026-12-07T20:00:00Z', { merged_at: '2026-12-07T22:00:00Z', updated_at: '2026-12-07T22:00:00Z' }), // Grenze: genau am Fensterbeginn gemergt und zuletzt bewegt
]
const COMMITS = {
  901: ['2026-12-07T23:09:00Z'],
  902: ['2026-12-08T01:20:00Z'],
  906: ['2026-12-07T20:00:00Z', '2026-12-08T01:55:00Z'],
  907: ['2026-12-08T05:00:00Z'],
}
const DATEN = { kommentare: KOMMENTARE, prs: PRS, commits: COMMITS }

// Fenster: labeled bis nächstes unlabeled, fremdes Label und doppeltes labeled zählen nicht, offenes Fenster bis jetzt.
const FENSTER = fensterAusEreignissen(EREIGNISSE, JETZT)
assert.deepEqual(FENSTER, [
  { beginn: t('2026-12-07T22:00:00Z'), ende: t('2026-12-08T10:00:00Z'), offen: false },
  { beginn: t('2026-12-08T22:00:00Z'), ende: JETZT, offen: true },
])
// Reihenfolge der API ist egal: umgekehrt geliefert, gleiches Ergebnis.
assert.deepEqual(fensterAusEreignissen([...EREIGNISSE].reverse(), JETZT), FENSTER)

// Grenze: Lücke genau 30 min zählt, 29 min nicht.
assert.deepEqual(lueckenBerechnen(0, min(59), [min(30)]), [{ von: 0, bis: min(30), ms: min(30) }])
assert.deepEqual(lueckenBerechnen(0, min(58), [min(29)]), [])
// Ereignisse außerhalb des Fensters zerteilen keine Lücke.
assert.deepEqual(lueckenBerechnen(min(10), min(50), [min(5), min(55)]), [{ von: min(10), bis: min(50), ms: min(40) }])

// Nacht 1: Bot-Kommentar und die vier Workflow-PRs (daten/, zug-, fahrt, chore(data)) liegen in der Lücke 23:09–01:55 und zerteilen sie nicht.
{
  const n = nachtAuswerten(FENSTER[0], DATEN)
  const lueckenUtc = n.luecken.map((l) => [new Date(l.von).toISOString().slice(11, 16), new Date(l.bis).toISOString().slice(11, 16), l.ms / 60_000])
  assert.deepEqual(lueckenUtc, [
    ['22:10', '22:40', 30],
    ['23:09', '01:55', 166],
    ['02:00', '05:00', 180],
    ['05:00', '09:00', 240],
    ['09:00', '10:00', 60],
  ])
  assert.equal(n.dauerMs, min(720))
  assert.equal(n.stillstandMs, min(676))
  assert.equal(n.arbeitMs, min(44))
  assert.equal(n.laengste.von, t('2026-12-08T05:00:00Z'))
  assert.equal(n.orchesterEnde, t('2026-12-08T09:00:00Z'))
  assert.equal(n.ereignisse, 9) // 3 Kommentare, 3 Eröffnungen (901, 906, 910), 3 Commits im Fenster
  assert.deepEqual([n.prsEroeffnet, n.prsGemergt], [3, 3]) // gemergt: 906, der alte 907 und 911 am Beginn; 901 erst nach dem Fenster, 902 ist Workflow
  assert.equal(zeileFormatieren(n), 'Nacht 07./08.12.: Arbeit 0,7 h / Stillstand 11,3 h (94 %), längste Lücke 06:00–10:00')
}

// Jede Teilbedingung der Workflow-Erkennung entscheidet allein; ein gewöhnlicher Zweig mit „zug“ in der Mitte ist Arbeit.
assert.equal(istWorkflowPr(pr(1, 'x', { head: { ref: 'daten/1' } })), true)
assert.equal(istWorkflowPr(pr(1, 'x', { head: { ref: 'zug-probe' } })), true)
assert.equal(istWorkflowPr(pr(1, 'x', { head: { ref: 'fahrt' } })), true)
assert.equal(istWorkflowPr(pr(1, 'x', { title: 'chore(data): x' })), true)
assert.equal(istWorkflowPr(pr(1, 'x', { head: { ref: 'fix/zug-ratsche' }, title: 'fix(zug): chore(data) erwähnt' })), false)

// Nacht 2 offen: 22:29 nach Beginn (29 min, keine Lücke), dann Stillstand bis jetzt.
{
  const n = nachtAuswerten(FENSTER[1], DATEN)
  assert.equal(n.offen, true)
  assert.deepEqual(n.luecken, [{ von: t('2026-12-08T22:29:00Z'), bis: JETZT, ms: min(151) }])
  assert.equal(n.orchesterEnde, null)
  assert.match(tabelleFormatieren([n]), /^Nacht 08\.\/09\.12\. {2}Fenster 23:00–jetzt 02:00, offen \(3,0 h\) {2}Arbeit 0,5 h {2}Stillstand 2,5 h \(84 %\)/)
}

// Nacht ohne Ereignis: alles Stillstand; Nacht ohne Lücke: längste Lücke „–“.
{
  const leer = nachtAuswerten({ beginn: 0, ende: min(60), offen: false }, {})
  assert.deepEqual([leer.stillstandMs, leer.arbeitMs, leer.anteil], [min(60), 0, 1])
  assert.equal(nachtAuswerten({ beginn: min(5), ende: min(5), offen: false }, {}).anteil, 0) // Fenster ohne Dauer
  const voll = nachtAuswerten({ beginn: t('2026-12-07T22:00:00Z'), ende: t('2026-12-07T22:20:00Z'), offen: false }, {})
  assert.equal(zeileFormatieren(voll), 'Nacht 07./08.12.: Arbeit 0,3 h / Stillstand 0,0 h (0 %), längste Lücke –')
}

// Längste Lücke: bei Gleichstand die erste.
{
  const n = nachtAuswerten({ beginn: 0, ende: min(120), offen: false }, { kommentare: [kommentar(new Date(min(60)).toISOString())] })
  assert.equal(n.laengste.von, 0)
}

// Nachtname: Monatswechsel, Beginn nach Mitternacht Berliner Zeit zählt zur Vornacht.
assert.equal(nachtName(t('2026-11-30T21:00:00Z')), '30.11./01.12.')
assert.equal(nachtName(t('2026-11-21T01:20:00Z')), '20./21.11.')
assert.equal(nachtName(t('2026-12-08T21:59:00Z')), '08./09.12.')
assert.equal(nachtName(t('2026-12-09T11:30:00Z')), '09./10.12.') // 12:30 Berlin: in UTC wäre es noch die Vornacht

// Fensterwahl: die letzten n; nur abgeschlossene lässt das offene weg.
assert.deepEqual(fensterWaehlen(FENSTER, { naechte: 1, nurAbgeschlossen: false }), [FENSTER[1]])
assert.deepEqual(fensterWaehlen(FENSTER, { naechte: 1, nurAbgeschlossen: true }), [FENSTER[0]])
assert.deepEqual(fensterWaehlen(FENSTER, { naechte: 7, nurAbgeschlossen: false }), FENSTER)

// Optionen: Standard 7, Fehler bei Unsinn.
assert.deepEqual(optionenLesen([]), { naechte: 7, json: false, zeile: false })
assert.deepEqual(optionenLesen(['--naechte', '3', '--json']), { naechte: 3, json: true, zeile: false })
assert.equal(optionenLesen(['--naechte', '1']).naechte, 1)
assert.throws(() => optionenLesen(['--naechte', '0']), /ganze Zahl/)
assert.throws(() => optionenLesen(['--naechte', 'x']), /ganze Zahl/)
assert.throws(() => optionenLesen(['--nacht']), /unbekannte Option/)

// Abruf über die gh-Attrappe: Seiten, Abbruch der PR-Liste, Commits nur für Arbeits-PRs, echter Aufrufer `ausfuehren`.
function attrappe() {
  const aufrufe = []
  const fuell = (n, x) => Array.from({ length: n }, () => x)
  const gh = async (args) => {
    const pfad = args[1]
    aufrufe.push(pfad)
    const seite = Number(/[?&]page=(\d+)/.exec(pfad)[1])
    let antwort = []
    // Seite 2 trägt vor der Fixture ein älteres abgeschlossenes Fenster (06./07.12.): --zeile muss trotzdem die letzte Nacht nehmen.
    if (pfad.includes('/events')) antwort = seite === 1 ? fuell(100, { event: 'commented', created_at: '2026-12-01T00:00:00Z' }) : [label('labeled', '2026-12-06T22:00:00Z'), label('unlabeled', '2026-12-07T06:00:00Z'), ...EREIGNISSE]
    else if (pfad.includes('/comments')) antwort = KOMMENTARE
    else if (/\/pulls\/\d+\/commits/.test(pfad)) antwort = (COMMITS[/pulls\/(\d+)/.exec(pfad)[1]] ?? []).map((date) => ({ commit: { committer: { date } } }))
    else if (pfad.includes('/pulls?')) {
      // Seite 1: 90 frische Workflow-PRs plus die Fixture (100 Stück, die letzte genau am Fensterbeginn bewegt) → Seite 2 wird gelesen.
      const frisch = fuell(90, pr(800, '2026-12-08T23:00:00Z', { head: { ref: 'daten/x' } }))
      // Seite 2: volle 100, die letzte alt → Schluss ohne Seite 3.
      antwort = seite === 1 ? [...frisch, ...PRS] : seite === 2 ? [...fuell(99, frisch[0]), pr(700, '2026-11-01T00:00:00Z')] : fuell(1, pr(999, '2026-12-08T23:00:00Z'))
    }
    return { code: 0, out: JSON.stringify(antwort) }
  }
  return { gh, aufrufe }
}
{
  const { gh, aufrufe } = attrappe()
  const zeile = await ausfuehren(['--zeile'], { gh, jetzt: JETZT })
  assert.equal(zeile, 'Nacht 07./08.12.: Arbeit 0,7 h / Stillstand 11,3 h (94 %), längste Lücke 06:00–10:00')
  assert.equal(aufrufe.filter((p) => p.includes('/events')).length, 2)
  assert.equal(aufrufe.filter((p) => p.includes('/pulls?')).length, 2) // Seite 3 nie gelesen
  assert.match(aufrufe.find((p) => p.includes('/comments')), /since=2026-12-07T22:00:00\.000Z/)
  assert.ok(aufrufe.filter((p) => p.includes('/issues/')).every((p) => p.startsWith(`repos/${REPO}/issues/4420/`)))
  assert.ok(aufrufe.every((p) => p.split('?').length === 2), 'genau ein ? je Pfad') // per_page hängt sich mit & an vorhandene Abfragen
  const commitAbrufe = aufrufe.filter((p) => p.includes('/commits')).map((p) => /pulls\/(\d+)/.exec(p)[1]).sort()
  // keine Workflow-PRs; 700 vor dem Fenster zuletzt bewegt, 908 erst nach Fensterende eröffnet; 910 und 911 liegen genau auf den Grenzen
  assert.deepEqual(commitAbrufe, ['901', '906', '907', '910', '911'])
}
// Ohne Ereignisse: keine Nacht, kein weiterer Abruf.
{
  const leer = async () => ({ code: 0, out: '[]' })
  assert.equal(await ausfuehren(['--zeile'], { gh: leer, jetzt: JETZT }), 'Nacht: kein abgeschlossenes Fenster gefunden')
  assert.deepEqual(JSON.parse(await ausfuehren(['--json'], { gh: leer, jetzt: JETZT })), { naechte: [], abrufe: 1 })
}
{
  const { gh } = attrappe()
  const text = await ausfuehren(['--json', '--naechte', '2'], { gh, jetzt: JETZT })
  assert.match(text, /^\{\n {2}"naechte": \[\n {4}\{\n {6}"beginn"/) // eingerückt, lesbar
  const json = JSON.parse(text)
  assert.equal(json.naechte.length, 2)
  assert.deepEqual([json.naechte[1].offen, json.naechte[1].ende], [true, JETZT])
  assert.equal(json.abrufe, 10) // 2 Ereignisse, 1 Kommentare, 2 PR-Seiten, 5 Commit-Listen
  const tabelle = await ausfuehren([], { gh: attrappe().gh, jetzt: JETZT })
  assert.match(tabelle, /Nacht 07\.\/08\.12\.[^\n]*\n {2}längste Lücke 06:00–10:00 {2}Orchester-Ende 10:00 {2}PRs eröffnet 3 \/ gemergt 3/)
  assert.match(tabelle, /\n {2}Lücken: 23:10–23:40 \(0:30\), 00:09–02:55 \(2:46\), 03:00–06:00 \(3:00\), 06:00–10:00 \(4:00\), 10:00–11:00 \(1:00\)\n/)
  assert.match(tabelle, /Fenster 23:00–jetzt 02:00, offen/)
  assert.match(tabelle, /^Nacht 06\.\/07\.12\. {2}Fenster 23:00–07:00 \(8,0 h\)/)
}
// Hauptmodul als Prozess (gh-Attrappe, leere Ereignisliste): Ausgabe und Exit 0; falsche Option: Meldung und Exit 1.
{
  const lauf = (args) => execFileSync(process.execPath, [fileURLToPath(new URL('./nacht-stillstand.mjs', import.meta.url)), ...args], { env: { ...process.env, ...GH_ENV }, encoding: 'utf8', timeout: 30_000, stdio: 'pipe' })
  assert.equal(lauf(['--zeile']), 'Nacht: kein abgeschlossenes Fenster gefunden\n')
  let fehler
  try { lauf(['--nacht']) } catch (e) { fehler = e }
  assert.deepEqual([fehler?.status, fehler?.stderr], [1, 'unbekannte Option: --nacht\n'])
}
rmSync(ORDNER, { recursive: true, force: true })
// Fehler im Abruf bricht ab, statt still leer zu rechnen.
await assert.rejects(ausfuehren([], { gh: async () => ({ code: 1, out: 'HTTP 403' }), jetzt: JETZT }), /fehlgeschlagen: HTTP 403/)
// Lange Fehlerantwort wird auf 200 Zeichen gekürzt.
await assert.rejects(ausfuehren([], { gh: async () => ({ code: 1, out: 'x'.repeat(300) }), jetzt: JETZT }), (e) => e.message.endsWith(`: ${'x'.repeat(200)}`))

console.log('nacht-stillstand: alle Fälle grün')
