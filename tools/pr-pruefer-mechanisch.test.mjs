/**
 * Urteil ohne Modellaufruf (tools/pr-pruefer-mechanisch.mjs) samt Verdrahtung: der Workflow-Schritt wird wirklich mit bash ausgeführt, der
 * Schritt „Protokoll und Freigabe“ mit einer gh-Attrappe, und jeder Leser des Urteils liest den erzeugten Kommentar.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parse } from 'yaml'
import { baueStand, schreibeKettenlog } from './pr-kettenlog.mjs'
import { MARKE_MECHANISCH, protokoll, roteKette, ueberlebende } from './pr-pruefer-mechanisch.mjs'
import { bestimmeModus } from './pr-pruefer-modus.mjs'
import { entscheide } from './pr-pruefer-nach-kette.mjs'
import { hatUrteil } from './pruefer-unfertig-wache.mjs'
import { prueferSperre } from './pr-nachrechnen-pruefer.mjs'
import { freigabe as mergerFreigabe, urteilIstOk } from './nacht-merger-wahl.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const KOPF = 'c'.repeat(40)
const BOT = 'github-actions[bot]'
const WURZEL = path.resolve(import.meta.dirname, '..')

// roteKette
const stand = (extra = {}) => ({
  kopf: KOPF,
  lauf: { status: 'completed', conclusion: 'failure' },
  basisOffen: false,
  jobs: [{ name: 'Kette – Logik 1', conclusion: 'failure' }, { name: 'Kette – Bau', conclusion: 'success' }, { name: 'PR-Prüfkette', conclusion: 'failure' }],
  rot: [{ job: 'Kette – Logik 1', eintraege: ['pipeline/check-a.ts (Exit 1)'] }],
  ...extra,
})
pruefe('roteKette: roter Job samt Eintrag, ohne Sammeljob', JSON.stringify(roteKette(stand(), KOPF)) === JSON.stringify({ jobs: [{ name: 'Kette – Logik 1', eintraege: ['pipeline/check-a.ts (Exit 1)'] }] }), roteKette(stand(), KOPF))
pruefe('roteKette: timed_out zählt', roteKette(stand({ lauf: { status: 'completed', conclusion: 'timed_out' } }), KOPF) !== null)
for (const [name, s] of [
  ['grüner Lauf', stand({ lauf: { status: 'completed', conclusion: 'success' } })],
  ['abgebrochener Lauf', stand({ lauf: { status: 'completed', conclusion: 'cancelled' } })],
  ['laufende Kette', stand({ lauf: { status: 'in_progress', conclusion: '' } })],
  ['Basis offen', stand({ basisOffen: true })],
  ['anderer Kopf', stand({ kopf: 'd'.repeat(40) })],
  ['nur der Sammeljob rot (Zug-Tor)', stand({ jobs: [{ name: 'PR-Prüfkette', conclusion: 'failure' }] })],
  ['nur der Sammler-Wächter rot', stand({ jobs: [{ name: 'Zweig daten/ nur für Sammler', conclusion: 'failure' }] })],
  ['kein Stand', null],
]) pruefe(`roteKette: keine Aussage bei ${name}`, roteKette(s, KOPF) === null, roteKette(s, KOPF))

// ueberlebende
const probe = (zahl, extra = '') => `Mutationsprobe zum Kopf ${KOPF} (Prüfstufe 2, Mutantenliste im Diff)\n- tools/mutationen/x.json: Lauf failure\n\n### tools/mutationen/x.json\n## Mutationsprobe für \`z\`\n\nÜberlebende: ${zahl} von 3\n\n| Nr | Mutant | Dateien | Urteil | fangender Test |\n|---|---|---|---|---|\n| 1 | Kontrolle | - | GRÜN |  |\n| 2 | Wert \\| getauscht | a.mjs | GRÜN (alle Tests grün) |  |\n| 3 | Aufruf weg | b.mjs | rot | t |\n${extra}`
pruefe('ueberlebende: Liste mit Zahl und Namen, ohne Kontrolle und rote', JSON.stringify(ueberlebende(probe(1), KOPF)) === JSON.stringify([{ liste: 'tools/mutationen/x.json', anzahl: 1, namen: ['Wert \\| getauscht'] }]), ueberlebende(probe(1), KOPF))
pruefe('ueberlebende: 0 Überlebende ist kein Befund', ueberlebende(probe(0), KOPF).length === 0)
pruefe('ueberlebende: Grundlauf rot („unbekannt“) ist kein Befund', ueberlebende(probe('unbekannt (Läufer'), KOPF).length === 0)
pruefe('ueberlebende: Probe eines anderen Kopfes zählt nicht', ueberlebende(probe(1), 'd'.repeat(40)).length === 0)
pruefe('protokoll: Namen aus dem PR-Lauf ohne Marken und Erwähnungen', !/[<@`*]/.test(protokoll(null, [{ liste: 'x', anzahl: 1, namen: ['<!-- @wer **`'] }]).split('\n## Befunde\n')[1].split('\n<!--')[0]))

// Kettenlog: der Stand entsteht aus denselben Daten wie die Übersicht
const log = '2026-12-26T00:00:00.0Z --- pipeline/check-a.ts (Exit 1), letzte Zeilen:\n'
const ausJobs = baueStand({ kopf: KOPF, lauf: { status: 'completed', conclusion: 'failure' }, jobs: [{ name: 'Kette – Logik 1', status: 'completed', conclusion: 'failure', log }] })
pruefe('baueStand: Job, Ergebnis und roter Eintrag', ausJobs.rot[0]?.eintraege[0] === 'pipeline/check-a.ts (Exit 1)' && ausJobs.jobs[0].conclusion === 'failure' && !ausJobs.basisOffen, ausJobs)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mechanisch-'))
const gh = (args) => (args.join(' ').includes('/jobs?') ? '1\tKette – Logik 1\tcompleted\tfailure\n' : args.some((a) => a.endsWith('/logs')) ? log : '5\tcompleted\tfailure\n')
await schreibeKettenlog({ repo: 'o/r', sha: KOPF, ordner: path.join(tmp, 'pruefer'), frist: 0, gh, warte: async () => {}, jetzt: () => 0 })
const geschrieben = JSON.parse(fs.readFileSync(path.join(tmp, 'pruefer', 'kettenlog-stand.json'), 'utf8'))
pruefe('schreibeKettenlog: legt kettenlog-stand.json ab', geschrieben.lauf?.conclusion === 'failure' && geschrieben.jobs.length === 1, geschrieben)

// Workflow: Reihenfolge und Sperren
const wf = parse(fs.readFileSync(path.join(WURZEL, '.github/workflows/pr-pruefer.yml'), 'utf8'))
const schritte = wf.jobs.pruefen.steps
const nr = (name) => schritte.findIndex((s) => s.name === name)
const mech = schritte.find((s) => s.id === 'mechanisch')
pruefe('Workflow: nach Kettenlog, Mutationsprobe und Freigabe ohne Modell, vor allen Claude-Schritten',
  [nr('Kettenlog bereitlegen'), nr('Mutationsprobe einlesen'), nr('Freigabe ohne Modell (nur Mod)')].every((i) => i >= 0 && i < schritte.indexOf(mech))
  && schritte.indexOf(mech) < schritte.findIndex((s) => String(s.uses).startsWith('anthropics/')))
const claude = schritte.filter((s) => String(s.uses).startsWith('anthropics/'))
pruefe('Workflow: jeder Claude-Schritt entfällt bei mechanisch=1', claude.length === 3 && claude.every((s) => s.if.includes("steps.mechanisch.outputs.mechanisch != '1'")), claude.map((s) => s.if))
const freigabe = schritte.find((s) => s.name === 'Protokoll und Freigabe')
pruefe('Workflow: ohne Modell gilt kein Abnahme-Modus', freigabe.env.MODUS === "${{ steps.mechanisch.outputs.mechanisch == '1' && 'voll' || steps.modus.outputs.modus }}", freigabe.env.MODUS)

// Ablauf: Schritt und Freigabe wirklich mit bash
const BASH = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
const ausgabe = path.join(tmp, 'ausgabe.txt')
const bin = path.join(tmp, 'bin')
fs.mkdirSync(bin)
const gerufen = path.join(tmp, 'gh.log')
const kommentarDatei = path.join(tmp, 'kommentar.md')
fs.writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\necho "$1 $2 $*" >> "${gerufen}"\n[ "$1 $2" = "pr view" ] && echo ${KOPF}\n[ "$1 $2" = "pr comment" ] && cp "$7" "${kommentarDatei}"\nexit 0\n`, { mode: 0o755 })
const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, RUNNER_TEMP: tmp, HEAD_SHA: KOPF, PR: '7', GH_TOKEN: 'tok-test', GITHUB_REPOSITORY: 'o/r', GITHUB_OUTPUT: ausgabe }
const fuehre = (skript, extra = {}) => spawnSync(BASH, ['-e', '-c', skript], { cwd: WURZEL, env: { ...env, ...extra }, encoding: 'utf8', timeout: 60_000 })
fs.writeFileSync(ausgabe, '')
const lauf = fuehre(mech.run)
pruefe('Ablauf: rote Kette meldet mechanisch=1', lauf.status === 0 && fs.readFileSync(ausgabe, 'utf8') === 'mechanisch=1\n', lauf.stderr)
const urteil = JSON.parse(fs.readFileSync(path.join(tmp, 'pruefer', 'urteil.json'), 'utf8'))
pruefe('Ablauf: urteil.json trägt aendern und den Kopf', urteil.urteil === 'aendern' && urteil.sha === KOPF, urteil)
const frei = fuehre(freigabe.run, { DIFF_ZUSTAND: 'ok', CHECKS: 'Checks rot: Kette – Logik 1', MODUS: 'voll', AENDERN_FREI: '0' })
const aufrufe = fs.existsSync(gerufen) ? fs.readFileSync(gerufen, 'utf8') : ''
pruefe('Ablauf: Kommentar und --request-changes, kein --approve', frei.status === 0 && aufrufe.includes('--request-changes') && !aufrufe.includes('--approve'), frei.stderr + frei.stdout)
const body = fs.readFileSync(kommentarDatei, 'utf8')
pruefe('Ablauf: erste Zeile in der gewohnten Form, roter Job genannt, Marke dabei',
  body.split('\n')[0] === `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **aendern**` && body.includes('Kette – Logik 1') && body.includes('pipeline/check-a.ts') && MARKE_MECHANISCH.test(body), body)

// Leser des Urteils
const kommentar = { user: { login: BOT }, author_association: 'NONE', body }
const pr = { state: 'open', draft: false, number: 7, head: { sha: KOPF, ref: 'fix/x', repo: { full_name: 'o/r' } }, base: { ref: 'zug', repo: { full_name: 'o/r' } }, user: { login: 'x' } }
pruefe('Leser nacht-merger: kein „ok“', !urteilIstOk('aendern') && mergerFreigabe([{ login: BOT, assoc: 'NONE', body, at: '2026-12-26T00:00:00Z' }], KOPF).frei === false)
pruefe('Leser pr-nachrechnen (pr-mergen, Sammelzug): Merge-Sperre', prueferSperre([{ createdAt: '2026-12-26T00:00:00Z', body }], [{ oid: KOPF, committedDate: '2026-12-26T00:00:00Z' }]) !== null)
pruefe('Leser Wache: Kopf hat ein Urteil', hatUrteil([kommentar], KOPF))
pruefe('Prüfmodus: zählt nicht als Runde, die nächste prüft voll', bestimmeModus([kommentar], '2').modus === 'voll' && bestimmeModus([kommentar], '2').auflagen.length === 0, bestimmeModus([kommentar], '2'))
const echt = { user: { login: BOT }, author_association: 'NONE', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **aendern**\n\nA1 x\n\n<!-- pruefer-modus: voll -->\n` }
pruefe('Prüfmodus: eine frühere echte Runde bleibt Auflage', bestimmeModus([echt, kommentar], '2').modus === 'abnahme' && bestimmeModus([echt, kommentar], '2').auflagen.length === 1)
pruefe('Nach Kette: gleiche Kette jetzt grün startet den Prüfer', entscheide({ kommentare: [kommentar], kopf: KOPF, pr, kette: 'success' }).los)
pruefe('Nach Kette: weiter rot startet nicht', !entscheide({ kommentare: [kommentar], kopf: KOPF, pr, kette: 'failure' }).los)
pruefe('Nach Kette: Urteil eines Modelllaufs bleibt', !entscheide({ kommentare: [echt], kopf: KOPF, pr, kette: 'success' }).los)
const nurMutanten = { user: { login: BOT }, body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **aendern**\n\n<!-- pruefer-mechanisch: mutanten -->\n` }
pruefe('Nach Kette: Urteil nur wegen Mutanten bleibt', !entscheide({ kommentare: [nurMutanten], kopf: KOPF, pr, kette: 'success' }).los)

fs.rmSync(tmp, { recursive: true, force: true })
if (fehler.length) {
  console.error(`pr-pruefer-mechanisch: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('pr-pruefer-mechanisch: alles in Ordnung')
