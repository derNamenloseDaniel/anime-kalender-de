/**
 * Test zu tools/merger-lauf-je-pr.mjs (N-335, 13.12.2026): Merger-Log je PR lesen, Urteil je PR.
 * Fixture tools/merger-lauf-je-pr-fixture.log = echte Zeilen aus dem Protokoll des Laufs von nacht-merger.yml 49051011361
 * (13.12., 01:25 bis 01:31: 4 GEMERGT, NACHGEZOGEN #6693 und ÜBERSPRUNGEN #6696/#6701 am Protokollende hinter der Merge-Runde)
 * plus echte Zeilen früherer Läufe (NACHGEZOGEN #6616 und #6527, NACHZUG WARTET #6597 und #6611).
 * Erwartete Urteile stehen fest im Test (gelesen aus dem Protokoll, nicht aus dem Prüfling).
 * Die Präfixliste wird gegen die Quelle (tools/nacht-merger*.mjs) gehalten: ein neues Präfix dort ohne Eintrag macht den Test rot.
 */
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRAEFIXE, formatiere, gruppiere, holeLog, leseArgumente, zerlegeZeile } from './merger-lauf-je-pr.mjs'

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
pruefe('Warnzeile', formatiere(neu).includes('⚠ WARNUNG: unbekannte Präfixe vor #<Nummer> (nicht in PRAEFIXE): NEUER FALL'), true)

// 7. Präfixliste gegen die Quelle: jedes Präfix `GROSSBUCHSTABEN #${` bzw. `GROSSBUCHSTABEN ${wo}` in tools/nacht-merger*.mjs steht in PRAEFIXE und umgekehrt.
const quellen = readdirSync(TOOLS).filter((d) => /^nacht-merger.*\.mjs$/.test(d) && !d.endsWith('.test.mjs'))
const gefunden = new Set()
for (const d of quellen) {
  for (const m of readFileSync(join(TOOLS, d), 'utf8').matchAll(/(?<![\p{L}-])([A-ZÄÖÜ][A-ZÄÖÜ-]*(?: [A-ZÄÖÜ][A-ZÄÖÜ-]*)*) (?:#\$\{|\$\{wo\})/gu)) gefunden.add(m[1])
}
const eigene = Object.keys(PRAEFIXE)
pruefe('Quelle hat Präfixe', quellen.length >= 5 && gefunden.size >= 15, true)
pruefe('Präfix in der Quelle, nicht in PRAEFIXE', [...gefunden].filter((p) => !eigene.includes(p)).sort(), [])
pruefe('Präfix in PRAEFIXE, nicht mehr in der Quelle', eigene.filter((p) => !gefunden.has(p)).sort(), [])

// 8. Abruf über REST: ohne ID erst die Laufliste, mit ID gleich der Job; Pfade fest.
const aufrufe = []
const gh = (args) => {
  aufrufe.push(args[0])
  if (args[0].includes('/workflows/nacht-merger.yml/runs')) return '{"workflow_runs":[{"id":4711}]}'
  if (args[0].endsWith('/runs/4711/jobs') || args[0].endsWith('/runs/815/jobs')) return '{"jobs":[{"id":99}]}'
  return 'LOG'
}
pruefe('Log ohne ID', holeLog(null, gh), 'LOG')
pruefe('Pfade ohne ID', aufrufe.map((a) => a.replace(/^repos\/[^/]+\/[^/]+\/actions\//, '')), ['workflows/nacht-merger.yml/runs?status=completed&per_page=1', 'runs/4711/jobs', 'jobs/99/logs'])
aufrufe.length = 0
pruefe('Log mit ID', holeLog('815', gh), 'LOG')
pruefe('Pfade mit ID', aufrufe.map((a) => a.replace(/^repos\/[^/]+\/[^/]+\/actions\//, '')), ['runs/815/jobs', 'jobs/99/logs'])
let meldung = ''
try { holeLog(null, () => '{"workflow_runs":[]}') } catch (e) { meldung = e.message }
pruefe('kein Lauf', meldung, 'kein abgeschlossener Lauf gefunden')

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

if (fehler > 0) {
  console.error(`${fehler} von ${anzahl} Prüfungen rot`)
  process.exit(1)
}
console.log(`merger-lauf-je-pr.test: ${anzahl} Prüfungen grün`)
