/**
 * Test zu tools/zweige-aufraeumen.mjs (Regeln a/b/c samt Grenzen, Plan, Budget, Liste, Trockenlauf), tools/zweige-aufraeumen-welt.mjs
 * (git/gh-Aufrufe mit Attrappe und mit einem echten Wegwerf-Repo) und .github/workflows/zweige-aufraeumen.yml.
 * Läuft mit `node tools/zweige-aufraeumen.test.mjs`, Exit ≠ 0 bei Fehlern. Keine Uhr, kein Netz: feste Zeit `JETZT`.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { MAX_LOESCHUNGEN, TAG_MS, lauf, listePruefen, loeschenLauf, plane, planSchreiben, urteil, wiederherstellen, zusammenfassung } from './zweige-aufraeumen.mjs'
import { echteWelt, liesCommitZeiten, liesLsRemote, namenOk, prZeile, pushAusgang } from './zweige-aufraeumen-welt.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}
const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), `ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const wegwerf = mkdtempSync(join(tmpdir(), 'zweige-aufraeumen-'))
process.on('exit', () => rmSync(wegwerf, { recursive: true, force: true }))

const JETZT = Date.parse('2026-12-13T04:17:00Z')
const R = 'o/r'
const sha = (n) => String(n).padStart(40, '0').replace(/0/g, (_, i) => (i % 2 ? 'a' : 'b')).slice(0, 40)
const KOPF = '1'.repeat(40)
const ANDERER = '2'.repeat(40)
/** Zweig mit Alter in ms (Standard 0 = ganz frisch, damit nur die geprüfte Regel entscheidet). */
const zw = (name, { kopf = KOPF, alter = 0 } = {}) => ({ name, sha: kopf, zeit: alter === null ? null : JETZT - alter })
const pr = (nummer, zweig, { status = 'CLOSED', kopf = KOPF, zuVor = 100 * TAG_MS, basis = 'zug', fremd = false } = {}) =>
  ({ nummer, zweig, kopf, basis, status, geschlossenAm: status === 'OPEN' ? null : zuVor === null ? null : JETZT - zuVor, fremd })
const regel = (z, prs = []) => {
  const u = urteil(z, prs, JETZT)
  return u.loeschen ? `${u.regel}${u.pr === null ? '' : `#${u.pr}`}` : `bleibt:${u.grund}`
}

// --- Regel a: PR mit genau diesem Kopf, seit ≥ 7 Tagen zu --------------------------------------------------------------
gleich('a: geschlossen vor genau 7 Tagen → löschen', regel(zw('fix/x'), [pr(5, 'fix/x', { zuVor: 7 * TAG_MS })]), 'a#5')
gleich('a: geschlossen vor 7 Tagen minus 1 ms → bleibt', regel(zw('fix/x'), [pr(5, 'fix/x', { zuVor: 7 * TAG_MS - 1 })]), 'bleibt:zu-jung')
gleich('a: gemergt vor 8 Tagen → löschen', regel(zw('fix/x'), [pr(5, 'fix/x', { status: 'MERGED', zuVor: 8 * TAG_MS })]), 'a#5')
gleich('a: Zweig selbst frisch, PR alt: nur der PR entscheidet', regel(zw('fix/x', { alter: 0 }), [pr(6, 'fix/x', { zuVor: 40 * TAG_MS })]), 'a#6')
gleich('a: PR ohne Schließzeit → nicht Regel a', regel(zw('fix/x'), [pr(5, 'fix/x', { zuVor: null })]), 'bleibt:zu-jung')
gleich('a: anderer Kopf (Zweig seitdem weitergewandert) → nicht a', regel(zw('fix/x', { kopf: ANDERER }), [pr(5, 'fix/x', { zuVor: 40 * TAG_MS })]), 'bleibt:zu-jung')
gleich('a: gleicher Kopf, anderer Zweigname → nicht a', regel(zw('fix/x'), [pr(5, 'fix/y', { zuVor: 40 * TAG_MS })]), 'bleibt:zu-jung')
gleich('a: PR aus einem Fork mit gleichem Namen und Kopf → nicht a', regel(zw('fix/x'), [pr(5, 'fix/x', { zuVor: 40 * TAG_MS, fremd: true })]), 'bleibt:zu-jung')
gleich('a: mehrere PRs gleicher Kopf, einer alt genug → löschen, nennt den passenden', regel(zw('fix/x'), [pr(5, 'fix/x', { zuVor: 2 * TAG_MS }), pr(4, 'fix/x', { zuVor: 9 * TAG_MS })]), 'a#4')
gleich('a: neuerer zu junger PR neben altem: neue Nummer nicht gewählt', regel(zw('fix/x'), [pr(9, 'fix/x', { zuVor: 1 * TAG_MS }), pr(4, 'fix/x', { zuVor: 9 * TAG_MS })]), 'a#4')
gleich('a: zwei PRs gleicher Kopf, beide alt genug → die höhere Nummer wird genannt', regel(zw('fix/x'), [pr(4, 'fix/x', { zuVor: 9 * TAG_MS }), pr(11, 'fix/x', { zuVor: 8 * TAG_MS })]), 'a#11')
gleich('a vor b: prtext mit altem geschlossenem PR → Regel a', regel(zw('prtext/x', { alter: 5 * TAG_MS }), [pr(5, 'prtext/x', { zuVor: 9 * TAG_MS })]), 'a#5')

// --- Regel b: prtext/*, letzter Commit vor mehr als 2 Tagen --------------------------------------------------------------
gleich('b: prtext 2 Tage plus 1 ms → löschen', regel(zw('prtext/x', { alter: 2 * TAG_MS + 1 })), 'b')
gleich('b: prtext genau 2 Tage → bleibt (mehr als)', regel(zw('prtext/x', { alter: 2 * TAG_MS })), 'bleibt:zu-jung')
gleich('b: prtext 1 Tag → bleibt', regel(zw('prtext/x', { alter: TAG_MS })), 'bleibt:zu-jung')
gleich('b: Nicht-prtext mit 5 Tagen → bleibt', regel(zw('fix/x', { alter: 5 * TAG_MS })), 'bleibt:zu-jung')
gleich('b: prtext ohne bekannte Commit-Zeit → bleibt', regel(zw('prtext/x', { alter: null })), 'bleibt:ohne-commit-zeit')
gleich('b: prtext mit gleichem Kopf in jungem geschlossenem PR (< 7 Tage), Alter > 2 Tage → b, nennt den PR', regel(zw('prtext/x', { alter: 3 * TAG_MS }), [pr(8, 'prtext/x', { zuVor: 1 * TAG_MS })]), 'b#8')
gleich('b: „prtext“ nur als Namensteil zählt nicht', regel(zw('fix/prtext/x', { alter: 5 * TAG_MS })), 'bleibt:zu-jung')

// --- Regel c: ohne PR, letzter Commit vor ≥ 30 Tagen -------------------------------------------------------------------
gleich('c: ohne PR, genau 30 Tage → löschen', regel(zw('fix/x', { alter: 30 * TAG_MS })), 'c')
gleich('c: ohne PR, 30 Tage minus 1 ms → bleibt', regel(zw('fix/x', { alter: 30 * TAG_MS - 1 })), 'bleibt:zu-jung')
gleich('c: ohne Commit-Zeit → bleibt', regel(zw('fix/x', { alter: null })), 'bleibt:ohne-commit-zeit')
gleich('c: alter PR-Name, anderer Kopf, 31 Tage → gilt als ohne PR → c', regel(zw('fix/x', { kopf: ANDERER, alter: 31 * TAG_MS }), [pr(5, 'fix/x', { zuVor: 40 * TAG_MS })]), 'c')
gleich('c: alter PR-Name, anderer Kopf, 10 Tage → bleibt', regel(zw('fix/x', { kopf: ANDERER, alter: 10 * TAG_MS }), [pr(5, 'fix/x', { zuVor: 40 * TAG_MS })]), 'bleibt:zu-jung')
gleich('c: gleicher Kopf, PR vor 3 Tagen geschlossen, Zweig 40 Tage alt → hat einen PR: kein c, bleibt bis Regel a', regel(zw('fix/x', { alter: 40 * TAG_MS }), [pr(5, 'fix/x', { zuVor: 3 * TAG_MS })]), 'bleibt:zu-jung')
gleich('c: PR eines anderen Zweigs mit gleichem Kopf zählt nicht als PR dieses Zweigs → c', regel(zw('fix/x', { alter: 40 * TAG_MS }), [pr(5, 'fix/y', { zuVor: 3 * TAG_MS })]), 'c')
gleich('c: PR-Kopf aus einem Fork zählt nicht → c', regel(zw('fix/x', { alter: 40 * TAG_MS }), [pr(5, 'fix/x', { zuVor: 3 * TAG_MS, fremd: true })]), 'c')

// --- Nie: offener PR, main, zug, Ausnahmen, Namen ------------------------------------------------------------------------
const UEBERALT = 400 * TAG_MS
gleich('offener PR, gleicher Name und Kopf, uralt → bleibt', regel(zw('fix/x', { alter: UEBERALT }), [pr(5, 'fix/x', { status: 'OPEN' })]), 'bleibt:offener-pr')
gleich('offener PR mit gleichem Namen, anderer Kopf → bleibt (Name entscheidet)', regel(zw('fix/x', { kopf: ANDERER, alter: UEBERALT }), [pr(5, 'fix/x', { status: 'OPEN' })]), 'bleibt:offener-pr')
gleich('offener PR UND alter geschlossener PR gleichen Namens → bleibt', regel(zw('fix/x', { alter: UEBERALT }), [pr(5, 'fix/x', { zuVor: 40 * TAG_MS }), pr(6, 'fix/x', { status: 'OPEN' })]), 'bleibt:offener-pr')
gleich('offener PR aus Fork mit gleichem Namen → bleibt (vorsichtig)', regel(zw('fix/x', { alter: UEBERALT }), [pr(5, 'fix/x', { status: 'OPEN', fremd: true })]), 'bleibt:offener-pr')
gleich('Basiszweig eines offenen PR → bleibt', regel(zw('feat/basis', { alter: UEBERALT }), [pr(5, 'fix/x', { status: 'OPEN', basis: 'feat/basis', kopf: ANDERER })]), 'bleibt:offener-pr')
gleich('Spitze gleich dem Kopf eines offenen PR (anderer Name) → bleibt', regel(zw('fix/alias', { alter: UEBERALT }), [pr(5, 'fix/x', { status: 'OPEN' })]), 'bleibt:kopf-offener-pr')
gleich('prtext mit offenem PR gleichen Namens → bleibt', regel(zw('prtext/x', { alter: UEBERALT }), [pr(5, 'prtext/x', { status: 'OPEN' })]), 'bleibt:offener-pr')
for (const n of ['main', 'zug']) {
  gleich(`${n}: uralt, ohne PR → bleibt`, regel(zw(n, { alter: UEBERALT })), 'bleibt:geschuetzt')
  gleich(`${n}: uralt, mit altem geschlossenem PR gleichen Kopfs → bleibt`, regel(zw(n, { alter: UEBERALT }), [pr(5, n, { zuVor: 40 * TAG_MS })]), 'bleibt:geschuetzt')
}
gleich('claude/auftrag-<n> (Reservierung, eigener Räumer) → bleibt', regel(zw('claude/auftrag-12', { alter: UEBERALT })), 'bleibt:reservierung')
gleich('claude/anderes zählt nicht als Reservierung → c', regel(zw('claude/zerlegen-skill', { alter: UEBERALT })), 'c')
gleich('archiv/* (bewusst aufbewahrt) → bleibt, auch uralt', regel(zw('archiv/akroot-importe', { alter: UEBERALT })), 'bleibt:archiv')
gleich('„archiv“ nur als Namensteil → c', regel(zw('fix/archiv/x', { alter: UEBERALT })), 'c')
for (const n of ['-evil', '--delete', 'a..b', 'x//y', 'foo/', 'x.lock', 'a b', 'a;b', 'a\nb', '']) {
  gleich(`unzulässiger Name ${JSON.stringify(n)} → bleibt`, regel(zw(n, { alter: UEBERALT })), 'bleibt:unzulaessiger-name')
}
pruefe('namenOk: erlaubte Namen', ['fix/x', 'prtext/a-b_c.d', 'bilder/ankuendigung-erwartet', 'daten/39540820072-20261021-0354', 'a'].every(namenOk))

// --- Plan: Grenze, Reihenfolge, Zählung ---------------------------------------------------------------------------------
{
  const viele = Array.from({ length: MAX_LOESCHUNGEN + 1 }, (_, i) => zw(`fix/b${String(i).padStart(3, '0')}`, { alter: 31 * TAG_MS + i * 1000 }))
  const p = plane({ zweige: viele, prs: [], jetzt: JETZT })
  gleich('Grenze: 401 Kandidaten → 400 löschen, 1 verschoben', [p.loeschen.length, p.verschoben.length], [400, 1])
  gleich('Grenze: verschoben wird der jüngste (älteste zuerst)', p.verschoben[0].zweig, 'fix/b000')
  pruefe('Grenze: kein Zweig doppelt', new Set(p.loeschen.map((e) => e.zweig)).size === 400)
  const genau = plane({ zweige: viele.slice(0, MAX_LOESCHUNGEN), prs: [], jetzt: JETZT })
  gleich('Grenze: genau 400 Kandidaten → alle, nichts verschoben', [genau.loeschen.length, genau.verschoben.length], [400, 0])
  const klein = plane({ zweige: viele.slice(0, 5), prs: [], jetzt: JETZT, max: 2 })
  gleich('Grenze: max wird angewandt', [klein.loeschen.length, klein.verschoben.length], [2, 3])
  gleich('Grenze: Standard ist 400', MAX_LOESCHUNGEN, 400)
}
{
  const p = plane({
    zweige: [zw('main', { alter: UEBERALT }), zw('zug'), zw('fix/offen', { alter: UEBERALT, kopf: ANDERER }), zw('prtext/alt', { alter: 3 * TAG_MS }), zw('fix/neu'), zw('fix/neu2'), zw('fix/ohne', { alter: 31 * TAG_MS })],
    prs: [pr(1, 'fix/offen', { status: 'OPEN', kopf: ANDERER })],
    jetzt: JETZT,
  })
  gleich('Plan: Einträge mit Regel und PR, älteste Spitze zuerst', p.loeschen, [{ zweig: 'fix/ohne', kopf: KOPF, regel: 'c', pr: null }, { zweig: 'prtext/alt', kopf: KOPF, regel: 'b', pr: null }])
  gleich('Plan: behalten gezählt je Grund', p.behalten, { geschuetzt: 2, 'offener-pr': 1, 'zu-jung': 2 })
}

// --- Zusammenfassung -----------------------------------------------------------------------------------------------------
{
  const plan = { loeschen: [{ zweig: 'prtext/x', kopf: 'a'.repeat(40), regel: 'b', pr: null }, { zweig: 'fix/y', kopf: 'b'.repeat(40), regel: 'a', pr: 12 }], verschoben: [{ zweig: 'fix/z', kopf: 'c'.repeat(40), regel: 'c', pr: null }], behalten: { 'zu-jung': 3 } }
  const md = zusammenfassung({ plan, repo: R, trocken: false, prAnzahl: 300 })
  pruefe('Summary: Zeile je Zweig mit Kopf, Regel, PR', md.includes(`| \`prtext/x\` | \`${'a'.repeat(40)}\` | b | – |`) && md.includes(`| \`fix/y\` | \`${'b'.repeat(40)}\` | a | #12 |`), md)
  pruefe('Summary: Zahlen je Regel und verschoben', md.includes('**2** (Regel a 1, b 1, c 0)') && md.includes('**1**'), md)
  pruefe('Summary: Verschobene mit Namen gemeldet', md.includes('⚠ 1 Kandidaten über der Grenze') && md.includes('fix/z'), md)
  pruefe('Summary: Wiederherstellungsbefehl (POST git/refs)', md.includes('gh api -X POST repos/o/r/git/refs -f ref=refs/heads/<zweig> -f sha=<kopf-sha>'), md)
  pruefe('Summary: Löschlauf ohne Trockenvermerk', !md.includes('Trockenlauf'))
  pruefe('Summary: Trockenlauf gekennzeichnet', zusammenfassung({ plan, repo: R, trocken: true, prAnzahl: 1 }).includes('Trockenlauf, es wird nichts gelöscht'))
  pruefe('Summary: ohne Verschobene keine Warnzeile', !zusammenfassung({ plan: { ...plan, verschoben: [] }, repo: R, trocken: false, prAnzahl: 1 }).includes('⚠'))
  gleich('wiederherstellen: genauer Befehl', wiederherstellen(R, { zweig: 'fix/y', kopf: 'b'.repeat(40) }), `gh api -X POST repos/o/r/git/refs -f ref=refs/heads/fix/y -f sha=${'b'.repeat(40)}`)
}

// --- Liste prüfen (fail closed) -------------------------------------------------------------------------------------------
{
  const gut = { zweig: 'fix/x', kopf: 'a'.repeat(40), regel: 'c' }
  const wirft = (daten) => {
    try {
      listePruefen(daten)
      return false
    } catch {
      return true
    }
  }
  pruefe('Liste: gültiger Eintrag', !wirft({ eintraege: [gut] }))
  pruefe('Liste: leere Liste ist gültig', !wirft({ eintraege: [] }))
  pruefe('Liste: ohne Feld eintraege', wirft({}) && wirft(null))
  pruefe('Liste: ohne Feld eintraege, Meldung nennt das Feld', (() => { try { listePruefen({}) } catch (e) { return /eintraege fehlt/.test(e.message) } return false })())
  for (const n of ['main', 'zug', 'archiv/x', 'claude/auftrag-3', '-x', 'a..b']) pruefe(`Liste: ${n} wird abgewiesen`, wirft({ eintraege: [gut, { ...gut, zweig: n }] }))
  pruefe('Liste: Kopf keine sha (kurz, Großbuchstaben, Zusatz)', ['abc', 'A'.repeat(40), `${'a'.repeat(40)} --x`, undefined].every((k) => wirft({ eintraege: [{ ...gut, kopf: k }] })))
  pruefe('Liste: unbekannte Regel', wirft({ eintraege: [{ ...gut, regel: 'd' }] }) && wirft({ eintraege: [{ ...gut, regel: undefined }] }))
  pruefe('Liste: 401 Einträge abgewiesen, 400 erlaubt', wirft({ eintraege: Array(401).fill(gut) }) && !wirft({ eintraege: Array(400).fill(gut) }))
}

// --- Plan schreiben und Löschlauf mit Attrappe-Welt -----------------------------------------------------------------------
function attrappe({ zweige = [], prs = [], ergebnis = {} } = {}) {
  const log = []
  return {
    log,
    repo: R,
    zeile: (t) => log.push(['zeile', t]),
    zweige: () => zweige,
    prs: () => prs,
    loesche: (zweig, kopf) => {
      log.push(['loesche', zweig, kopf])
      return ergebnis[zweig] ?? { status: 'ok' }
    },
  }
}
const aufrufe = (w, art) => w.log.filter((e) => e[0] === art)
const ordnerJe = (n) => join(wegwerf, n)
{
  const ordner = ordnerJe('plan1')
  const summary = join(wegwerf, 'summary1.md')
  const w = attrappe({ zweige: [zw('main'), zw('prtext/alt', { alter: 3 * TAG_MS }), zw('fix/neu')], prs: [pr(1, 'fix/x')] })
  const plan = planSchreiben({ welt: w, ordner, jetzt: JETZT, env: { GITHUB_STEP_SUMMARY: summary } })
  const datei = JSON.parse(readFileSync(join(ordner, 'loeschliste.json'), 'utf8'))
  gleich('planSchreiben: Liste in der Datei', datei.eintraege, [{ zweig: 'prtext/alt', kopf: KOPF, regel: 'b', pr: null }])
  gleich('planSchreiben: Plan zurück, keine Löschung', [plan.loeschen.length, aufrufe(w, 'loesche').length], [1, 0])
  pruefe('planSchreiben: zusammenfassung.md und Job-Summary tragen den Zweig', readFileSync(join(ordner, 'zusammenfassung.md'), 'utf8').includes('prtext/alt') && readFileSync(summary, 'utf8').includes('prtext/alt'))
  gleich('planSchreiben: Datei nennt Repo und Zeit', [datei.repo, datei.erstellt], [R, '2026-12-13T04:17:00.000Z'])
}
{
  const ordner = ordnerJe('plan2')
  const w = attrappe({ zweige: [zw('prtext/alt', { alter: 3 * TAG_MS })] })
  let wirft = ''
  try {
    planSchreiben({ welt: w, ordner, jetzt: JETZT, env: {} })
  } catch (e) {
    wirft = e.message
  }
  pruefe('planSchreiben: Zweigliste ohne main → wirft, schreibt nichts', /ohne main/.test(wirft) && !existsSync(join(ordner, 'loeschliste.json')), wirft)
}
{
  // PR-Abruf scheitert: nichts geplant, nichts geschrieben (fail closed)
  const ordner = ordnerJe('plan3')
  const w = attrappe({ zweige: [zw('main')] })
  w.prs = () => {
    throw new Error('HTTP 502')
  }
  const code = lauf(['--plan', ordner], w, { jetzt: JETZT, env: {} })
  pruefe('lauf --plan: PR-Abruf scheitert → Exit 1, keine Datei', code === 1 && !existsSync(join(ordner, 'loeschliste.json')) && /FEHLER: HTTP 502/.test(aufrufe(w, 'zeile')[0][1]))
}
function liste(n, eintraege) {
  const ordner = ordnerJe(n)
  mkdirSync(ordner, { recursive: true })
  writeFileSync(join(ordner, 'loeschliste.json'), JSON.stringify({ eintraege }))
  return ordner
}
const E = (zweig, regel = 'c') => ({ zweig, kopf: sha(zweig.length), regel })
{
  const ordner = liste('l1', [E('fix/a'), E('fix/b'), E('prtext/c', 'b')])
  const w = attrappe()
  const b = loeschenLauf({ welt: w, ordner, trocken: false, env: {} })
  gleich('Löschlauf: jeder Eintrag mit Name und geplantem Kopf', aufrufe(w, 'loesche').map((e) => [e[1], e[2]]), [['fix/a', sha(5)], ['fix/b', sha(5)], ['prtext/c', sha(8)]])
  gleich('Löschlauf: Bilanz', b, { ok: 3, bewegt: 0, weg: 0, fehler: 0 })
}
{
  const ordner = liste('l2', [E('fix/a'), E('fix/b'), E('fix/c')])
  const w = attrappe()
  const b = loeschenLauf({ welt: w, ordner, trocken: true, env: {} })
  gleich('Trockenlauf: kein einziges Löschen', aufrufe(w, 'loesche').length, 0)
  pruefe('Trockenlauf: meldet „würde löschen“ je Zweig und die Bilanz', aufrufe(w, 'zeile').filter((e) => e[1].startsWith('würde löschen: fix/')).length === 3 && /^Trockenlauf: gelöscht 3/.test(aufrufe(w, 'zeile').at(-1)[1]) && b.ok === 3)
  gleich('lauf --loeschen --trocken: Exit 0, nichts gelöscht', [lauf(['--loeschen', ordner, '--trocken'], w, { env: {} }), aufrufe(w, 'loesche').length], [0, 0])
  gleich('lauf --loeschen ohne --trocken löscht', [lauf(['--loeschen', ordner], w, { env: {} }), aufrufe(w, 'loesche').length], [0, 3])
}
{
  const ordner = liste('l3', [E('fix/a'), E('fix/b'), E('fix/c')])
  const w = attrappe({ ergebnis: { 'fix/b': { status: 'fehler', text: 'HTTP 403' } } })
  gleich('Fehler bei einem Zweig: die anderen laufen weiter, Exit 1', [lauf(['--loeschen', ordner], w, { env: {} }), aufrufe(w, 'loesche').length], [1, 3])
  pruefe('Fehler: Zeile nennt Zweig und Grund', aufrufe(w, 'zeile').some((e) => e[1].startsWith('fehler: fix/b (c) — HTTP 403')))
  const w2 = attrappe({ ergebnis: { 'fix/b': { status: 'bewegt' }, 'fix/c': { status: 'weg' } } })
  gleich('bewegt und schon weg sind kein Fehler: Exit 0', lauf(['--loeschen', ordner], w2, { env: {} }), 0)
  pruefe('Bilanz „bewegt (bleibt) 1, schon weg 1“ gemeldet', /gelöscht 1, bewegt \(bleibt\) 1, schon weg 1, Fehler 0/.test(aufrufe(w2, 'zeile').at(-1)[1]), aufrufe(w2, 'zeile').at(-1)[1])
}
{
  const ordner = liste('l4', [E('fix/a'), E('main')])
  const w = attrappe()
  gleich('ungültige Liste (main): Exit 1, kein Löschen', [lauf(['--loeschen', ordner], w, { env: {} }), aufrufe(w, 'loesche').length], [1, 0])
  const w2 = attrappe()
  gleich('Liste fehlt: Exit 1, kein Löschen', [lauf(['--loeschen', ordnerJe('gibtsnicht')], w2, { env: {} }), aufrufe(w2, 'loesche').length], [1, 0])
}
for (const args of [[], ['--plan'], ['--loeschen'], ['--anders', 'x']]) {
  const w = attrappe()
  gleich(`lauf ${JSON.stringify(args)}: Exit 2 mit Aufruf-Zeile`, [lauf(args, w, {}), /Aufruf/.test(aufrufe(w, 'zeile')[0][1]), aufrufe(w, 'loesche').length], [2, true, 0])
}

// --- Welt: reine Leser ----------------------------------------------------------------------------------------------------
gleich('liesLsRemote', [...liesLsRemote(`${'a'.repeat(40)}\trefs/heads/fix/x\n${'b'.repeat(40)}\trefs/heads/main\nmüll\n${'c'.repeat(40)}\trefs/tags/v1\n`)], [['fix/x', 'a'.repeat(40)], ['main', 'b'.repeat(40)]])
gleich('liesCommitZeiten: ms, Name ohne Namensraum, Müll weg', [...liesCommitZeiten(`${'a'.repeat(40)}\t1700000000\trefs/aufraeumen/fix/x\nkaputt\n${'b'.repeat(40)}\tx\trefs/aufraeumen/y\n${'c'.repeat(40)}\t5\trefs/heads/z`)], [['fix/x', { sha: 'a'.repeat(40), zeit: 1700000000000 }]])
gleich('prZeile', prZeile({ number: 4, headRefName: 'fix/x', headRefOid: KOPF, baseRefName: 'zug', state: 'MERGED', closedAt: '2026-12-01T00:00:00Z', isCrossRepository: false }), { nummer: 4, zweig: 'fix/x', kopf: KOPF, basis: 'zug', status: 'MERGED', geschlossenAm: Date.parse('2026-12-01T00:00:00Z'), fremd: false })
gleich('prZeile: offen ohne closedAt, Fork', [prZeile({ number: 4, headRefName: 'a', headRefOid: KOPF, baseRefName: 'zug', state: 'OPEN', closedAt: null, isCrossRepository: true })].map((p) => [p.geschlossenAm, p.fremd]), [[null, true]])
gleich('pushAusgang', ['! [rejected] x -> x (stale info)', 'error: failed to push some refs', 'error: unable to delete \'x\': remote ref does not exist', 'fatal: Authentication failed'].map(pushAusgang), ['bewegt', 'fehler', 'weg', 'fehler'])

// --- Welt: gh und git mit Attrappe ------------------------------------------------------------------------------------------
{
  const aufruf = []
  const antworten = []
  const ausfuehren = (befehl, args, opt) => {
    aufruf.push({ befehl, args, opt })
    const a = antworten.shift()
    if (a instanceof Error) throw a
    return a ?? ''
  }
  const FELDER = 'number,headRefName,headRefOid,baseRefName,isCrossRepository,state,closedAt'
  const offenPr = { number: 1, headRefName: 'fix/o', headRefOid: KOPF, baseRefName: 'zug', isCrossRepository: false, state: 'OPEN', closedAt: null }
  const zuPr = { number: 2, headRefName: 'fix/z', headRefOid: ANDERER, baseRefName: 'zug', isCrossRepository: false, state: 'MERGED', closedAt: '2026-11-01T00:00:00Z' }
  antworten.push(JSON.stringify([offenPr]), JSON.stringify([{ ...offenPr, closedAt: null }, zuPr]))
  const w = echteWelt({ ausfuehren, repo: R, prFenster: 1234 })
  const liste_ = w.prs()
  gleich('prs: zwei gh-Aufrufe, offen vollständig, dann Fenster', aufruf.map((a) => [a.befehl, a.args.join(' ')]), [['gh', `pr list --repo ${R} --state open --limit 1000 --json ${FELDER}`], ['gh', `pr list --repo ${R} --state all --limit 1234 --json ${FELDER}`]])
  gleich('prs: offener PR einmal (nicht doppelt), geschlossener dazu', liste_.map((p) => [p.nummer, p.status]), [[1, 'OPEN'], [2, 'MERGED']])
  pruefe('prs: nur gh, kein api (GraphQL-Eimer, kein REST)', aufruf.every((a) => a.befehl === 'gh' && a.args[0] === 'pr'))
  antworten.push(JSON.stringify(Array(1000).fill(offenPr)))
  let msg = ''
  try {
    w.prs()
  } catch (e) {
    msg = e.message
  }
  pruefe('prs: 1000 offene PRs gelesen → Abbruch (Liste vielleicht unvollständig)', /Grenze 1000/.test(msg), msg)
  antworten.push(new Error('HTTP 502'))
  let wirft = false
  try {
    w.prs()
  } catch {
    wirft = true
  }
  pruefe('prs: gh-Fehler wirft (nichts geplant)', wirft)
}
{
  const aufruf = []
  const a40 = 'a'.repeat(40)
  const b40 = 'b'.repeat(40)
  const antworten = [
    `${a40}\trefs/heads/fix/x\n${b40}\trefs/heads/main\n`,
    '',
    `${a40}\t1700000000\trefs/aufraeumen/fix/x\n${'c'.repeat(40)}\t1700000500\trefs/aufraeumen/main\n`,
    'delete refs/aufraeumen/fix/x\ndelete refs/aufraeumen/main\n',
    '',
  ]
  const ausfuehren = (befehl, args, opt) => {
    aufruf.push({ befehl, args, opt })
    return antworten.shift() ?? ''
  }
  const w = echteWelt({ ausfuehren, repo: R })
  const z = w.zweige()
  gleich('zweige: ls-remote, Fetch mit tree:0 in den privaten Namensraum, for-each-ref, Aufräumen mit stdin', aufruf.map((a) => [a.befehl, a.args.slice(0, 5).join(' ')]), [['git', 'ls-remote --heads origin'], ['git', 'fetch --no-tags --quiet --filter=tree:0 origin'], ['git', 'for-each-ref --format=%(objectname)%09%(committerdate:unix)%09%(refname) refs/aufraeumen/'], ['git', 'for-each-ref --format=delete %(refname) refs/aufraeumen/'], ['git', 'update-ref --stdin']])
  pruefe('zweige: Fetch-Refspec nur nach refs/aufraeumen/', aufruf[1].args.includes('+refs/heads/*:refs/aufraeumen/*'))
  pruefe('zweige: Aufräumen reicht die delete-Zeilen über stdin', aufruf[4].opt.input === 'delete refs/aufraeumen/fix/x\ndelete refs/aufraeumen/main\n')
  gleich('zweige: Zeit passt (sha gleich) → ms; sha bewegt → null', z, [{ name: 'fix/x', sha: a40, zeit: 1700000000000 }, { name: 'main', sha: b40, zeit: null }])
}
{
  const aufruf = []
  let antwort = ''
  const ausfuehren = (befehl, args, opt) => {
    aufruf.push({ befehl, args, opt })
    if (antwort instanceof Error) throw antwort
    return antwort
  }
  const w = echteWelt({ ausfuehren, repo: R })
  const k = 'a'.repeat(40)
  gleich('loesche: ok', w.loesche('fix/x', k), { status: 'ok' })
  gleich('loesche: Befehl (Lease auf die geplante Spitze, Zweig als Löschauftrag)', aufruf[0].args, ['push', '--porcelain', `--force-with-lease=refs/heads/fix/x:${k}`, 'origin', ':refs/heads/fix/x'])
  const vorher = aufruf.length
  pruefe('loesche: unzulässiger Name oder sha → fehler, kein git-Aufruf', ['-x', 'a..b', 'main\n--x'].every((n) => w.loesche(n, k).status === 'fehler') && w.loesche('fix/x', 'abc').status === 'fehler' && aufruf.length === vorher)
  antwort = Object.assign(new Error('Command failed'), { stderr: ' ! [rejected]        fix/x (stale info)\nerror: failed to push some refs' })
  gleich('loesche: Lease verletzt → bewegt', w.loesche('fix/x', k).status, 'bewegt')
  antwort = Object.assign(new Error('Command failed'), { stderr: "error: unable to delete 'fix/x': remote ref does not exist" })
  gleich('loesche: Zweig gab es nicht → weg', w.loesche('fix/x', k).status, 'weg')
  antwort = Object.assign(new Error('Command failed'), { stderr: 'remote: Permission denied\nfatal: unable to access' })
  gleich('loesche: anderer Fehler → fehler mit Text', [w.loesche('fix/x', k).status, w.loesche('fix/x', k).text.includes('Command failed')], ['fehler', true])
  let wirft = false
  try {
    echteWelt({ ausfuehren, repo: 'kein repo' })
  } catch {
    wirft = true
  }
  pruefe('ungültiges Repo wirft', wirft)
}

// --- Welt mit echtem git (Wegwerf-Repo): Lease, Fetch, Namensraum ------------------------------------------------------------
{
  let datum = '2026-01-02T03:04:05Z'
  const git = (cwd, ...args) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000, windowsHide: true, env: { ...process.env, GIT_COMMITTER_DATE: datum, GIT_AUTHOR_DATE: datum } })
  const bare = join(wegwerf, 'fern.git')
  const klon = join(wegwerf, 'klon')
  const zweiter = join(wegwerf, 'zweiter')
  mkdirSync(bare)
  git(bare, 'init', '--bare', '-b', 'main')
  git(bare, 'config', 'uploadpack.allowFilter', 'true')
  git(wegwerf, 'clone', bare, klon)
  git(klon, 'checkout', '-b', 'main')
  writeFileSync(join(klon, 'a.txt'), 'a')
  git(klon, 'add', 'a.txt')
  git(klon, 'commit', '-m', 'eins')
  git(klon, 'push', 'origin', 'main')
  for (const z of ['prtext/alt', 'fix/bleibt', 'fix/bewegt']) git(klon, 'push', 'origin', `main:refs/heads/${z}`)
  const rev = (cwd, ref) => git(cwd, 'rev-parse', ref).trim()
  const kopf = rev(klon, 'HEAD')
  const echt = (extra = {}) => echteWelt({ repo: R, ausfuehren: (b, a, o) => execFileSync(b, a, { ...o, cwd: klon, timeout: 60000 }), ...extra })
  const w = echt()
  const z = w.zweige()
  gleich('echtes git: Zweige mit Spitze und Commit-Zeit der Spitze (ms)', z.map((e) => [e.name, e.sha === kopf, e.zeit]).sort((a, b) => (a[0] < b[0] ? -1 : 1)), ['fix/bewegt', 'fix/bleibt', 'main', 'prtext/alt'].map((n) => [n, true, Date.parse('2026-01-02T03:04:05Z')]))
  gleich('echtes git: privater Namensraum danach leer', git(klon, 'for-each-ref', 'refs/aufraeumen/').trim(), '')
  // fix/bewegt: ein anderer Klon schiebt den Zweig weiter, bevor gelöscht wird
  git(wegwerf, 'clone', bare, zweiter)
  datum = '2026-02-10T00:00:00Z'
  git(zweiter, 'checkout', 'fix/bewegt')
  writeFileSync(join(zweiter, 'b.txt'), 'b')
  git(zweiter, 'add', 'b.txt')
  git(zweiter, 'commit', '-m', 'zwei')
  git(zweiter, 'push', 'origin', 'fix/bewegt')
  gleich('echtes git: Lease auf alter Spitze, Zweig inzwischen bewegt → bewegt, Zweig bleibt', [w.loesche('fix/bewegt', kopf).status, git(bare, 'rev-parse', '--verify', 'refs/heads/fix/bewegt').trim() === rev(zweiter, 'HEAD')], ['bewegt', true])
  gleich('echtes git: Lease passt → ok, Zweig weg', [w.loesche('prtext/alt', kopf).status, git(bare, 'branch', '--list', 'prtext/alt').trim()], ['ok', ''])
  const nochmal = w.loesche('prtext/alt', kopf)
  pruefe('echtes git: zweiter Versuch, Zweig schon weg → nicht „ok“, wirft nicht', nochmal.status !== 'ok', JSON.stringify(nochmal))
  gleich('echtes git: fremde Zweige bleiben', git(bare, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/').trim().split('\n').sort(), ['fix/bewegt', 'fix/bleibt', 'main'])
  // ganzer Weg: Plan aus echtem git, Löschlauf mit echtem Push, Sicherung der Liste vor dem ersten Löschen
  const ordner = ordnerJe('echt')
  const fern = echteWelt({ repo: R, zeile: () => {}, ausfuehren: (b, a, o) => (b === 'gh' ? '[]' : execFileSync(b, a, { ...o, cwd: klon, timeout: 60000 })) })
  const spaet = Date.parse('2026-03-01T00:00:00Z') // fix/bleibt: Spitze vom 02.01. (58 Tage) → c; fix/bewegt: Spitze vom 10.02. (19 Tage) bleibt; main bleibt
  const plan = planSchreiben({ welt: fern, ordner, jetzt: spaet, env: {} })
  gleich('echtes git, Plan: nur der alte Zweig ohne PR (c); main und der jüngere bleiben', plan.loeschen.map((e) => [e.zweig, e.regel, e.kopf === kopf]), [['fix/bleibt', 'c', true]])
  const b = loeschenLauf({ welt: fern, ordner, trocken: false, env: {} })
  gleich('echtes git, Löschlauf: Bilanz', b, { ok: 1, bewegt: 0, weg: 0, fehler: 0 })
  gleich('echtes git: übrig bleiben main und fix/bewegt', git(bare, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/').trim().split('\n').sort(), ['fix/bewegt', 'main'])
}

// --- Workflow ---------------------------------------------------------------------------------------------------------------
{
  const text = readFileSync(join(wurzel, '.github/workflows/zweige-aufraeumen.yml'), 'utf8')
  const wf = parse(text)
  const job = wf.jobs.raeumen
  const cron = wf.on.schedule?.[0]?.cron ?? ''
  const [minute, stunde, tag, monat, wochentag] = cron.split(' ')
  pruefe('Workflow: genau ein Cron, wöchentlich (Wochentag gesetzt, Tag/Monat *)', wf.on.schedule.length === 1 && tag === '*' && monat === '*' && /^[0-6]$/.test(wochentag), cron)
  pruefe('Workflow: Cron-Minute ungerade (nie die volle Stunde, nie die Zehnerminute)', Number(minute) % 2 === 1 && Number(minute) % 5 !== 0 && /^\d+$/.test(stunde), cron)
  gleich('Workflow: dispatch-Eingabe trocken: boolean, Standard true', [wf.on.workflow_dispatch.inputs.trocken.type, wf.on.workflow_dispatch.inputs.trocken.default], ['boolean', true])
  gleich('Workflow: Rechte workflow-weit nur lesend', wf.permissions, { contents: 'read' })
  gleich('Workflow: Job schreibt Inhalte (Zweige löschen), liest PRs, sonst nichts', job.permissions, { contents: 'write', 'pull-requests': 'read' })
  pruefe('Workflow: kein Geheimnis, kein PAT (nur github.token)', !/secrets\./.test(JSON.stringify(wf)) && !/\bPAT\b|_PAT|TOKEN_PAT/.test(JSON.stringify(wf)) && (text.match(/\$\{\{ github\.token \}\}/g) ?? []).length >= 1)
  pruefe('Workflow: Gruppe, nie abbrechen (kein zweiter Lauf gleichzeitig)', wf.concurrency.group === 'zweige-aufraeumen' && wf.concurrency['cancel-in-progress'] === false)
  const namen = job.steps.map((s) => s.name ?? s.uses)
  const plan = job.steps.findIndex((s) => /--plan/.test(s.run ?? ''))
  const artefakt = job.steps.findIndex((s) => /upload-artifact/.test(s.uses ?? ''))
  const loeschen = job.steps.findIndex((s) => /--loeschen/.test(s.run ?? ''))
  gleich('Workflow: Schritt-Kennungen, auf die sich die Bedingungen beziehen, gibt es', [job.steps[plan].id, job.steps[artefakt].id], ['plan', 'artefakt'])
  pruefe('Workflow: Reihenfolge Plan → Artefakt → Löschen (Liste ist vor dem ersten Löschen gesichert)', plan >= 0 && plan < artefakt && artefakt < loeschen, namen.join(' | '))
  gleich('Workflow: Artefakt 90 Tage, aus dem Plan-Ordner', [job.steps[artefakt].with['retention-days'], job.steps[artefakt].with.path.includes('${{ runner.temp }}')], [90, true])
  pruefe('Workflow: Artefakt auch bei Fehlern im Plan-Schritt hochladen, aber nur wenn der Plan lief', /always\(\)|!cancelled\(\)/.test(job.steps[artefakt].if ?? '') && job.steps[artefakt]['if'].includes("steps.plan.outcome == 'success'"))
  pruefe('Workflow: Löschschritt nur nach erfolgreichem Plan UND hochgeladenem Artefakt', /steps\.plan\.outcome == 'success'/.test(job.steps[loeschen].if ?? '') && /steps\.artefakt\.outcome == 'success'/.test(job.steps[loeschen].if ?? ''), job.steps[loeschen].if)
  const trocken = job.steps[loeschen].env.TROCKEN
  pruefe('Workflow: trocken nur bei dispatch ohne ausdrückliches "false"; der Zeitplan löscht', trocken.includes("github.event_name == 'workflow_dispatch'") && trocken.includes("!= 'false'"), trocken)
  pruefe('Workflow: Löschschritt: --trocken hängt am Schalter, kein Ausdruck in run', /\$TROCKEN/.test(job.steps[loeschen].run) && /--trocken/.test(job.steps[loeschen].run) && !job.steps.some((s) => /\$\{\{/.test(s.run ?? '')))
  pruefe('Workflow: gh und git mit dem Token des Laufs (checkout bewahrt die Anmeldung für den Push)', job.steps.find((s) => /--plan/.test(s.run ?? '')).env.GH_TOKEN === '${{ github.token }}' && job.steps[0].with?.['persist-credentials'] !== false)
  pruefe('Workflow: Frist für den Job gesetzt', Number(job['timeout-minutes']) >= 20 && Number(job['timeout-minutes']) <= 60)
}

console.log(`zweige-aufraeumen.test: ${anzahl} Prüfungen, ${fehler} Fehler`)
process.exit(fehler === 0 ? 0 : 1)
