/**
 * Test zu tools/merger-lauf-je-pr.mjs (N-335, 13.12.2026): Merger-Log je PR lesen, Urteil je PR.
 * Fixture tools/merger-lauf-je-pr-fixture.log = echte Zeilen aus dem Protokoll des Laufs von nacht-merger.yml 49051011361
 * (13.12., 01:25 bis 01:31: 4 GEMERGT, NACHGEZOGEN #6693 und ÜBERSPRUNGEN #6696/#6701 am Protokollende hinter der Merge-Runde)
 * plus echte Zeilen früherer Läufe (NACHGEZOGEN #6616 und #6527, NACHZUG WARTET #6597 und #6611).
 * Erwartete Urteile stehen fest im Test (gelesen aus dem Protokoll, nicht aus dem Prüfling).
 * Die Präfixliste wird gegen die Quelle (tools/nacht-merger*.mjs) gehalten: ein neues Präfix dort ohne Eintrag macht den Test rot.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PRAEFIXE, ersteZeile, formatiere, ghMit, gruppiere, holeLog, ladeLog, leseArgumente, zerlegeZeile } from './merger-lauf-je-pr.mjs'

const TOOLS = dirname(fileURLToPath(import.meta.url))
const SKRIPT = join(TOOLS, 'merger-lauf-je-pr.mjs')
const LOG = readFileSync(join(TOOLS, 'merger-lauf-je-pr-fixture.log'), 'utf8')

let fehler = 0
let anzahl = 0
function pruefe(name, ist, soll) {
  anzahl++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) {
    fehler++
    console.error(`✗ ${name}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`)
  }
}
const urteil = (g, n) => g.prs.get(n)?.urteil.split(' (')[0]
const ohneZeilen = (text, ...praefixe) => text.split('\n').filter((z) => !praefixe.some((p) => z.includes(p))).join('\n')

// 1. Urteile je PR aus dem echten Protokoll, mindestens zwei PRs je Urteil.
const g = gruppiere(LOG)
for (const n of [6686, 6695, 6697, 6699]) pruefe(`GEMERGT #${n}`, urteil(g, n), 'GEMERGT')
for (const n of [6527, 6616, 6693]) pruefe(`NACHGEZOGEN #${n}`, urteil(g, n), 'NACHGEZOGEN')
for (const n of [6484, 6597, 6611, 6692, 6696, 6698, 6700, 6701, 6702, 6703]) pruefe(`ÜBERSPRUNGEN #${n}`, urteil(g, n), 'ÜBERSPRUNGEN')
pruefe('Zählung 17 PRs', g.prs.size, 17)
pruefe('Grund #6702', g.prs.get(6702).urteil, 'ÜBERSPRUNGEN (Mergestatus UNSTABLE, nicht CLEAN)')
pruefe('Grund #6597 nennt das Präfix NACHZUG WARTET', g.prs.get(6597).urteil.startsWith('ÜBERSPRUNGEN (NACHZUG WARTET: Kandidat #6527 unterwegs'), true)
pruefe('keine unbekannten Präfixe im echten Protokoll', g.unbekannt, [])

// 2. Zeilen in Protokollreihenfolge: bei #6693 steht ZEIT vor NACHGEZOGEN, danach die Erwähnungen in den Zeilen von #6696 und #6701.
pruefe('Zeilenfolge #6693', g.prs.get(6693).zeilen.map((z) => z.split(':')[0]), ['ZEIT #6693', 'NACHGEZOGEN #6693', 'ÜBERSPRUNGEN #6696', 'ÜBERSPRUNGEN #6701'])
pruefe('Zeilenfolge #6686', g.prs.get(6686).zeilen.map((z) => z.split(' ')[0]), ['GEMERGT', 'NACHPRÜFUNG', 'ZEIT'])

// 3. „ohne Grundzeile“: die Grundzeilen von #6696 und #6701 fehlen (nur ZEIT bleibt), eindeutig erkennbar; andere bleiben unberührt.
const ohne = gruppiere(ohneZeilen(LOG, 'ÜBERSPRUNGEN #6696:', 'ÜBERSPRUNGEN #6701:'))
pruefe('ohne Grundzeile #6696', ohne.prs.get(6696).urteil, 'ohne Grundzeile')
pruefe('ohne Grundzeile #6701', ohne.prs.get(6701).urteil, 'ohne Grundzeile')
pruefe('#6693 bleibt NACHGEZOGEN', ohne.prs.get(6693).urteil, 'NACHGEZOGEN')
const text = formatiere(ohne)
pruefe('Endzeile #6696', /#6696\n {2}ZEIT #6696[^\n]*\n {2}Urteil: ohne Grundzeile\n/.test(text), true)
pruefe('Zählzeile nennt ohne Grundzeile', text.includes('2 ohne Grundzeile'), true)

// 4. Subjekt-Regel: Eine Nummer nur im Text macht keinen PR zum Subjekt (#6693 wird in den Zeilen von #6696 genannt).
const ohne6693 = gruppiere(ohneZeilen(LOG, 'NACHGEZOGEN #6693:'))
pruefe('nur erwähnt, nicht Subjekt', ohne6693.prs.get(6693).urteil, 'ohne Grundzeile')

// 5. Die letzte Grundzeile gilt (auch wenn eine ältere ÜBERSPRUNGEN dahinter steht, die Reihenfolge entscheidet).
const kette = (...z) => gruppiere(z.join('\n')).prs.get(7).urteil
pruefe('ÜBERSPRUNGEN dann GEMERGT', kette('ÜBERSPRUNGEN #7: a', 'GEMERGT #7: b'), 'GEMERGT')
pruefe('GEMERGT dann ÜBERSPRUNGEN', kette('GEMERGT #7: b', 'ÜBERSPRUNGEN #7: a'), 'ÜBERSPRUNGEN (a)')
pruefe('Info-Zeile danach ändert nichts', kette('GEMERGT #7: b', 'ZEIT #7: lesen 1.0 s'), 'GEMERGT')
pruefe('Trockenlauf', kette('WÜRDE MERGEN #7: x (Trockenlauf)'), 'TROCKENLAUF (x (Trockenlauf))')
pruefe('längstes Präfix gewinnt', zerlegeZeile('2026-12-13T01:25:58.0527298Z KONFLIKT-ALARM ENDE #7: Mergestatus CLEAN').praefix, 'KONFLIKT-ALARM ENDE')
pruefe('Zeitstempel und ##[-Zeilen', [zerlegeZeile('##[group]Run #7'), zerlegeZeile('Nacht-Merger: 4 gemergt, 0 Fehler, 5 Kandidaten')], [null, null])
pruefe('Nummer zweimal in einer Zeile: eine Zeile', gruppiere('ÜBERSPRUNGEN #9: Nachzug für #9').prs.get(9).zeilen.length, 1)
pruefe('PRs aufsteigend, auch wenn das Log anders ordnet', formatiere(gruppiere('GEMERGT #30: a\nGEMERGT #4: b')).split('\n').filter((z) => /^#\d+$/.test(z)), ['#4', '#30'])
pruefe('--pr ohne Treffer', formatiere(gruppiere('GEMERGT #4: b'), 5).includes('#5: im Log nicht genannt'), true)
pruefe('Wortteil ist keine Nummer', zerlegeZeile('Commit abc#123 und GH-#9x'), null)

// 6. Unbekanntes Präfix wird laut gemeldet, der PR hat dann keine Grundzeile.
const neu = gruppiere('2026-12-13T01:25:58.0Z NEUER FALL #8: etwas Neues')
pruefe('unbekanntes Präfix', neu.unbekannt, ['NEUER FALL'])
pruefe('Urteil bei unbekanntem Präfix', neu.prs.get(8).urteil, 'ohne Grundzeile')
pruefe('Warnzeile', formatiere(neu).includes('⚠ WARNUNG: unbekannte Präfixe vor #<Nummer> (nicht in GRUNDZEILEN/BEGLEITZEILEN): NEUER FALL'), true)
pruefe('Warnzeile mit zwei Präfixen', formatiere(gruppiere('NEU EINS #8: a\nNEU ZWEI #9: b')).split('\n').pop(), '⚠ WARNUNG: unbekannte Präfixe vor #<Nummer> (nicht in GRUNDZEILEN/BEGLEITZEILEN): NEU EINS, NEU ZWEI')

// 6b. Jedes Präfix der Liste mit festem Urteil (Soll aus der Absicht: Grundzeilen begründen, Begleitzeilen nicht).
const SOLL = [
  ['GEMERGT', 'GEMERGT'],
  ['NACHGEZOGEN', 'NACHGEZOGEN'],
  ['ÜBERSPRUNGEN', 'ÜBERSPRUNGEN (x)'],
  ['NACHZUG WARTET', 'ÜBERSPRUNGEN (NACHZUG WARTET: x)'],
  ['NACHZUG RIEGEL', 'ÜBERSPRUNGEN (NACHZUG RIEGEL: x)'],
  ['NACHZUG FEHLGESCHLAGEN', 'ÜBERSPRUNGEN (NACHZUG FEHLGESCHLAGEN: x)'],
  ['KETTE FEHLT', 'ÜBERSPRUNGEN (KETTE FEHLT: x)'],
  ['KETTE HÄNGT', 'ÜBERSPRUNGEN (KETTE HÄNGT: x)'],
  ['URTEIL FEHLT', 'ÜBERSPRUNGEN (URTEIL FEHLT: x)'],
  ['ÜBERNAHME WARTET', 'ÜBERSPRUNGEN (ÜBERNAHME WARTET: x)'],
  ['ÜBERNAHME RIEGEL', 'ÜBERSPRUNGEN (ÜBERNAHME RIEGEL: x)'],
  ['ÜBERNAHME FEHLGESCHLAGEN', 'ÜBERSPRUNGEN (ÜBERNAHME FEHLGESCHLAGEN: x)'],
  ['VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN', 'ÜBERSPRUNGEN (VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN: x)'],
  ['MERGE FEHLGESCHLAGEN', 'ÜBERSPRUNGEN (MERGE FEHLGESCHLAGEN: x)'],
  ['NICHT GEMERGT', 'ÜBERSPRUNGEN (NICHT GEMERGT: x)'],
  ['WÜRDE MERGEN', 'TROCKENLAUF (x)'],
  ['WÜRDE NACHZIEHEN', 'TROCKENLAUF (x)'],
  ['WÜRDE ÜBERNAHME ANSTOSSEN', 'TROCKENLAUF (x)'],
  ['ZEIT', 'ohne Grundzeile'],
  ['ZUG-TESTS', 'ohne Grundzeile'],
  ['MUTANTENLISTEN', 'ohne Grundzeile'],
  ['EREIGNIS', 'ohne Grundzeile'],
  ['NACHPRÜFUNG OFFEN', 'ohne Grundzeile'],
  ['KEINE NACHPRÜFUNG', 'ohne Grundzeile'],
  ['NACHPRÜFUNG-LABEL FEHLGESCHLAGEN', 'ohne Grundzeile'],
  ['MERGER-LABEL FEHLGESCHLAGEN', 'ohne Grundzeile'],
  ['ÜBERNAHME ANGESTOSSEN', 'ohne Grundzeile'],
  ['KONFLIKT-ALARM', 'ohne Grundzeile'],
  ['KONFLIKT-ALARM ENDE', 'ohne Grundzeile'],
]
pruefe('Präfixliste = Soll-Tabelle', [...PRAEFIXE].sort(), SOLL.map(([p]) => p).sort())
for (const [p, soll] of SOLL)pruefe(`Urteil nach ${p}`, gruppiere(`${p} #5: x`).prs.get(5).urteil, soll)
pruefe('zerlegeZeile bekannt', zerlegeZeile('2026-12-13T01:29:34.1644587Z GEMERGT #6699: a'), { text: 'GEMERGT #6699: a', praefix: 'GEMERGT', subjekt: 6699, unbekannt: null, nummern: [6699] })
pruefe('zerlegeZeile unbekannt', zerlegeZeile('NEUER FALL #8: b (#9)'), { text: 'NEUER FALL #8: b (#9)', praefix: null, subjekt: null, unbekannt: 'NEUER FALL', nummern: [8, 9] })
pruefe('zerlegeZeile ohne Präfix', zerlegeZeile('Fahrt-PR #8: b'), { text: 'Fahrt-PR #8: b', praefix: null, subjekt: null, unbekannt: null, nummern: [8] })
pruefe('Zeilenende CRLF', zerlegeZeile('GEMERGT #6: a\r').text, 'GEMERGT #6: a')
pruefe('BOM und Zeitstempel', zerlegeZeile('﻿2026-12-13T01:29:34.1644587Z GEMERGT #6: a').text, 'GEMERGT #6: a')
pruefe(
  'Ausgabe genau',
  formatiere(gruppiere('GEMERGT #4: b\nZEIT #4: z\nÜBERSPRUNGEN #3: a')),
  '#3\n  ÜBERSPRUNGEN #3: a\n  Urteil: ÜBERSPRUNGEN (a)\n\n#4\n  GEMERGT #4: b\n  ZEIT #4: z\n  Urteil: GEMERGT\n\n2 PRs: 1 ÜBERSPRUNGEN, 1 GEMERGT',
)
pruefe('Ausgabe leer', formatiere(gruppiere('nichts')), '0 PRs: keine')
pruefe('Ausgabe --pr genau', formatiere(gruppiere('GEMERGT #4: b'), 4), '#4\n  GEMERGT #4: b\n  Urteil: GEMERGT\n\n1 PRs: 1 GEMERGT')
pruefe('erste Zeile der Fehlermeldung', ersteZeile(new Error('eins\nzwei')), 'eins')

// 7. Präfixliste gegen die Quelle: jedes Präfix `GROSSBUCHSTABEN #${` bzw. `GROSSBUCHSTABEN ${wo}` in tools/nacht-merger*.mjs steht in PRAEFIXE und umgekehrt.
const quellen = readdirSync(TOOLS).filter((d) => /^nacht-merger.*\.mjs$/.test(d) && !d.endsWith('.test.mjs'))
const gefunden = new Set()
for (const d of quellen) {
  for (const m of readFileSync(join(TOOLS, d), 'utf8').matchAll(/(?<![\p{L}-])([A-ZÄÖÜ][A-ZÄÖÜ-]*(?: [A-ZÄÖÜ][A-ZÄÖÜ-]*)*) (?:#\$\{|\$\{wo\})/gu)) gefunden.add(m[1])
}
const eigene = PRAEFIXE
pruefe('Quelle hat Präfixe', quellen.length >= 5 && gefunden.size >= 15, true)
pruefe('Präfix in der Quelle, nicht in PRAEFIXE', [...gefunden].filter((p) => !eigene.includes(p)).sort(), [])
pruefe('Präfix in PRAEFIXE, nicht mehr in der Quelle', eigene.filter((p) => !gefunden.has(p)).sort(), [])

// 8. Abruf über REST: ohne ID erst die Laufliste, mit ID gleich der Job; Pfade fest.
const aufrufe = []
const gh = (args) => {
  const pfad = args.at(-1)
  aufrufe.push(pfad)
  if (pfad.includes('/workflows/nacht-merger.yml/runs')) return '{"workflow_runs":[{"id":4711}]}'
  if (pfad.endsWith('/runs/4711/jobs?per_page=100') || pfad.endsWith('/runs/815/jobs?per_page=100')) return '{"jobs":[{"id":99}]}'
  return 'LOG'
}
pruefe('Log ohne ID', holeLog(null, gh), 'LOG')
pruefe('Pfade ohne ID', aufrufe.map((a) => a.replace(/^repos\/[^/]+\/[^/]+\/actions\//, '')), ['workflows/nacht-merger.yml/runs?status=completed&per_page=1', 'runs/4711/jobs?per_page=100', 'jobs/99/logs'])
aufrufe.length = 0
pruefe('Log mit ID', holeLog('815', gh), 'LOG')
pruefe('Pfade mit ID', aufrufe.map((a) => a.replace(/^repos\/[^/]+\/[^/]+\/actions\//, '')), ['runs/815/jobs?per_page=100', 'jobs/99/logs'])
let meldung = ''
try { holeLog(null, () => '{"workflow_runs":[]}') } catch (e) { meldung = e.message }
pruefe('kein Lauf', meldung, 'kein abgeschlossener Lauf gefunden')
for (const [antwort, soll] of [['{"jobs":[]}', 'Lauf 5 hat keinen Job'], ['{}', 'Lauf 5 hat keinen Job']]) {
  let m = ''
  try { holeLog('5', () => antwort) } catch (e) { m = e.message }
  pruefe(`Lauf ohne Job ${antwort}`, m, soll)
}
const lese = (p) => `DATEI ${p}`
pruefe('ladeLog aus Datei', ladeLog({ datei: 'a.log', lauf: '815', pr: null }, gh, lese), 'DATEI a.log')
pruefe('ladeLog per REST', ladeLog({ datei: null, lauf: '815', pr: null }, gh, lese), 'LOG')
const gesehen = []
pruefe('ghMit', ghMit((...a) => { gesehen.push(a); return 'ANTWORT' }, ['x/y']), 'ANTWORT')
pruefe('ghMit Aufruf', gesehen, [['gh', ['api', 'x/y'], { encoding: 'utf8', timeout: 120000, maxBuffer: 67108864, windowsHide: true }]])
// Import allein startet nichts (kein Abruf, keine Ausgabe).
const stumm = spawnSync(process.execPath, ['--input-type=module', '-e', `import ${JSON.stringify(pathToFileURL(SKRIPT).href)}`], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
pruefe('Import still', [stumm.status, stumm.stdout, stumm.stderr], [0, '', ''])

// 9. Argumente.
pruefe('Argumente', leseArgumente(['123', '--pr', '6696']), { lauf: '123', datei: null, pr: 6696 })
pruefe('Argument --datei', leseArgumente(['--datei', 'x.log']), { lauf: null, datei: 'x.log', pr: null })
let arg = ''
try { leseArgumente(['--quatsch']) } catch (e) { arg = e.message }
pruefe('unbekanntes Argument', arg, 'unbekanntes Argument --quatsch')
for (const [args, soll] of [[['--datei'], '--datei braucht einen Pfad'], [['--pr'], '--pr braucht eine Nummer'], [['--pr', 'x'], '--pr braucht eine Nummer']]) {
  let m = ''
  try { leseArgumente(args) } catch (e) { m = e.message }
  pruefe(`Argumente ${args.join(' ')}`, m, soll)
}

// 10. Prozess: Exit-Code und Ausgabe; --pr filtert; fehlende Datei gibt Exit 1.
const env = { ...process.env }
if (env.NODE_OPTIONS) env.NODE_OPTIONS = env.NODE_OPTIONS.replace(/(?:\S*[\\/])?tools[\\/]bestand-sperre\.cjs/, join(TOOLS, 'bestand-sperre.cjs').replace(/\\/g, '/'))
const lauf = (...args) => spawnSync(process.execPath, [SKRIPT, ...args], { env, encoding: 'utf8', timeout: 60_000, windowsHide: true })
const voll = lauf('--datei', join(TOOLS, 'merger-lauf-je-pr-fixture.log'))
pruefe('Prozess Exit 0', voll.status, 0)
pruefe('Prozess Schlusszeile', voll.stdout.trimEnd().split('\n').pop(), '17 PRs: 10 ÜBERSPRUNGEN, 3 NACHGEZOGEN, 4 GEMERGT')
const eins = lauf('--datei', join(TOOLS, 'merger-lauf-je-pr-fixture.log'), '--pr', '6693')
pruefe('--pr zeigt nur einen PR', eins.stdout.split('\n').filter((z) => /^#\d+$/.test(z)), ['#6693'])
const weg = lauf('--datei', join(TOOLS, 'gibt-es-nicht.log'))
pruefe('fehlende Datei Exit 1', [weg.status, weg.stderr.startsWith('merger-lauf-je-pr: ENOENT')], [1, true])

// 11. Prozess ohne --datei: das Skript fragt eine gh-Attrappe (Node-Skript, über MERGER_LAUF_GH_SKRIPT) per REST; sie antwortet nur auf die
// genauen Abrufe (Laufliste, Jobliste MIT ?per_page=100, Job-Log), sonst Exit 1 mit den bekommenen Argumenten.
const R = 'repos/derNamenloseDaniel/anime-kalender-de/actions'
const werk = mkdtempSync(join(tmpdir(), 'merger-lauf-je-pr-'))
try {
  const attrappe = join(werk, 'gh-attrappe.mjs')
  writeFileSync(attrappe, `import { readFileSync } from 'node:fs'
const antworten = {
  ${JSON.stringify(`api ${R}/workflows/nacht-merger.yml/runs?status=completed&per_page=1`)}: '{"workflow_runs":[{"id":815}]}',
  ${JSON.stringify(`api ${R}/runs/815/jobs?per_page=100`)}: '{"jobs":[{"id":99}]}',
  ${JSON.stringify(`api ${R}/runs/42/jobs?per_page=100`)}: '{"jobs":[{"id":99}]}',
  ${JSON.stringify(`api --allow-escape-sequences ${R}/jobs/99/logs`)}: readFileSync(${JSON.stringify(join(TOOLS, 'merger-lauf-je-pr-fixture.log'))}, 'utf8'),
}
const frage = process.argv.slice(2).join(' ')
if (frage in antworten) process.stdout.write(antworten[frage])
else { process.stderr.write('Attrappe: unerwartet ' + frage + '\\n'); process.exit(1) }
`)
  const mitGh = (...args) => spawnSync(process.execPath, [SKRIPT, ...args], { env: { ...env, MERGER_LAUF_GH_SKRIPT: attrappe }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
  const ohneId = mitGh()
  pruefe('REST ohne ID: Exit 0', [ohneId.status, ohneId.stderr], [0, ''])
  pruefe('REST ohne ID: Schlusszeile', ohneId.stdout.trimEnd().split('\n').pop(), '17 PRs: 10 ÜBERSPRUNGEN, 3 NACHGEZOGEN, 4 GEMERGT')
  pruefe('REST ohne ID: Urteil #6693', ohneId.stdout.includes('#6693\n  ZEIT #6693') && ohneId.stdout.includes('  Urteil: NACHGEZOGEN\n\n#6695'), true)
  const mitId = mitGh('42', '--pr', '6693')
  pruefe('REST mit ID und --pr', [mitId.status, mitId.stdout.split('\n').filter((z) => /^#\d+$/.test(z))], [0, ['#6693']])
  const falsch = mitGh('43')
  pruefe('REST: unbekannter Abruf gibt Exit 1 und Fehlerzeile', [falsch.status, falsch.stderr.includes(`Attrappe: unerwartet api ${R}/runs/43/jobs?per_page=100\nmerger-lauf-je-pr: Command failed`)], [1, true])
} finally {
  rmSync(werk, { recursive: true, force: true })
}

if (fehler > 0) {
  console.error(`${fehler} von ${anzahl} Prüfungen rot`)
  process.exit(1)
}
console.log(`merger-lauf-je-pr.test: ${anzahl} Prüfungen grün`)
