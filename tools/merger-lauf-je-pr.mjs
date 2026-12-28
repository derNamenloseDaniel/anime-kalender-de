/**
 * Merger-Lauf je PR lesen (N-335, 13.12.2026). Anlass: Ein Grep nur nach ÜBERSPRUNGEN und GEMERGT im Log von Lauf 49051011361
 * hielt 6693 und 6696 für still übersprungen; ihre Grundzeilen (NACHGEZOGEN, ÜBERSPRUNGEN …) standen am Protokollende.
 *
 *   node tools/merger-lauf-je-pr.mjs [<Lauf-ID>] [--datei <Log>] [--pr <Nummer>]
 *
 * Ohne Lauf-ID: letzter abgeschlossener Lauf von nacht-merger.yml (gh api REST). Gruppiert jede Logzeile, die `#<Nummer>` nennt,
 * nach PR (Reihenfolge wie im Log) und schließt jeden PR mit „Urteil: GEMERGT | ÜBERSPRUNGEN (<Grund>) | NACHGEZOGEN |
 * TROCKENLAUF (<Grund>) | ohne Grundzeile“. Maßgeblich ist die LETZTE Grundzeile, deren Subjekt (die Nummer direkt hinter dem
 * Präfix) der PR ist; eine Nummer nur im Text (z. B. „Nachzug für #6693“) macht keinen PR zum Subjekt.
 * Die Präfixlisten stehen in `GRUNDZEILEN` und `BEGLEITZEILEN`; tools/merger-lauf-je-pr.test.mjs hält sie gegen die Quelle
 * (tools/nacht-merger*.mjs) synchron, zur Laufzeit meldet das Werkzeug unbekannte Präfixe als ⚠ WARNUNG.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const WORKFLOW = 'nacht-merger.yml'

/** Präfix einer Grundzeile (begründet, was mit dem PR geschah) → Urteilswort. Bei ÜBERSPRUNGEN durch ein anderes Präfix steht das Präfix im Grund. */
export const GRUNDZEILEN = {
  GEMERGT: 'GEMERGT',
  NACHGEZOGEN: 'NACHGEZOGEN',
  ÜBERSPRUNGEN: 'ÜBERSPRUNGEN',
  'NACHZUG WARTET': 'ÜBERSPRUNGEN',
  'NACHZUG RIEGEL': 'ÜBERSPRUNGEN',
  'NACHZUG FEHLGESCHLAGEN': 'ÜBERSPRUNGEN',
  'KETTE FEHLT': 'ÜBERSPRUNGEN',
  'KETTE HÄNGT': 'ÜBERSPRUNGEN',
  'URTEIL FEHLT': 'ÜBERSPRUNGEN',
  'ÜBERNAHME WARTET': 'ÜBERSPRUNGEN',
  'ÜBERNAHME RIEGEL': 'ÜBERSPRUNGEN',
  'ÜBERNAHME FEHLGESCHLAGEN': 'ÜBERSPRUNGEN',
  'VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN': 'ÜBERSPRUNGEN',
  'MERGE FEHLGESCHLAGEN': 'ÜBERSPRUNGEN',
  'NICHT GEMERGT': 'ÜBERSPRUNGEN',
  'WÜRDE MERGEN': 'TROCKENLAUF',
  'WÜRDE NACHZIEHEN': 'TROCKENLAUF',
  'WÜRDE ÜBERNAHME ANSTOSSEN': 'TROCKENLAUF',
}
/** Präfixe von Zeilen, die einen PR nur begleiten (ändern sein Urteil nicht). */
export const BEGLEITZEILEN = ['ZEIT', 'ZUG-TESTS', 'MUTANTENLISTEN', 'EREIGNIS', 'NACHPRÜFUNG OFFEN', 'KEINE NACHPRÜFUNG', 'NACHPRÜFUNG-LABEL FEHLGESCHLAGEN', 'MERGER-LABEL FEHLGESCHLAGEN', 'ÜBERNAHME ANGESTOSSEN', 'KONFLIKT-ALARM', 'KONFLIKT-ALARM ENDE']
export const PRAEFIXE = [...Object.keys(GRUNDZEILEN), ...BEGLEITZEILEN]

const ZEITSTEMPEL = /^﻿?\d{4}-\d\d-\d\dT[\d:.]+Z /
const NUMMER = /(?<![#\w])#(\d+)\b/g
/** Unbekanntes Präfix: Großbuchstabenwörter direkt vor `#<Nummer>` am Zeilenanfang. */
const UNBEKANNT = /^([A-ZÄÖÜ][A-ZÄÖÜ-]*(?: [A-ZÄÖÜ][A-ZÄÖÜ-]*)*) #\d+/

/** Zerlegt eine Logzeile in { text, praefix, subjekt, unbekannt, nummern }; ohne `#<Nummer>` (oder als `##[`-Zeile des Runners) null. */
export function zerlegeZeile(roh) {
  const text = roh.replace(ZEITSTEMPEL, '').replace(/\r$/, '')
  if (text.startsWith('##[')) return null
  const nummern = [...text.matchAll(NUMMER)].map((m) => Number(m[1]))
  if (nummern.length === 0) return null
  for (const p of PRAEFIXE) {
    const m = text.startsWith(`${p} #`) ? /^#(\d+)/.exec(text.slice(p.length + 1)) : null
    if (m) return { text, praefix: p, subjekt: Number(m[1]), unbekannt: null, nummern }
  }
  const u = UNBEKANNT.exec(text)
  return { text, praefix: null, subjekt: null, unbekannt: u === null ? null : u[1], nummern }
}

function urteilVon(grundzeile) {
  if (grundzeile === null) return 'ohne Grundzeile'
  const urteil = GRUNDZEILEN[grundzeile.praefix]
  if (urteil === 'GEMERGT' || urteil === 'NACHGEZOGEN') return urteil
  const rest = grundzeile.text.slice(grundzeile.praefix.length).replace(/^ #\d+:? ?/, '')
  const grund = urteil === 'ÜBERSPRUNGEN' && grundzeile.praefix !== 'ÜBERSPRUNGEN' ? `${grundzeile.praefix}: ${rest}` : rest
  return `${urteil} (${grund})`
}

/** Gruppiert ein Log je PR. Rückgabe { prs: Map<Nummer, { zeilen, urteil }>, unbekannt: string[] }, Schlüssel nach erster Nennung im Log. */
export function gruppiere(logText) {
  const zeilenJePr = new Map()
  const unbekannt = new Set()
  const grund = new Map()
  for (const roh of logText.split('\n')) {
    const z = zerlegeZeile(roh)
    if (z === null) continue
    if (z.unbekannt !== null) unbekannt.add(z.unbekannt)
    for (const n of new Set(z.nummern)) zeilenJePr.set(n, [...(zeilenJePr.get(n) ?? []), z.text])
    if (z.praefix !== null && Object.hasOwn(GRUNDZEILEN, z.praefix)) grund.set(z.subjekt, z)
  }
  const prs = new Map([...zeilenJePr].map(([n, zeilen]) => [n, { zeilen, urteil: urteilVon(grund.get(n) ?? null) }]))
  return { prs, unbekannt: [...unbekannt] }
}

/** Ausgabetext: je PR Kopfzeile, Zeilen, Endzeile; am Ende Zählung und Warnung bei unbekannten Präfixen. */
export function formatiere({ prs, unbekannt }, nurPr = null) {
  const ausgabe = []
  const zaehl = new Map()
  for (const n of [...prs.keys()].sort((a, b) => a - b)) {
    const e = prs.get(n)
    const wort = e.urteil.split(' (')[0]
    zaehl.set(wort, (zaehl.get(wort) ?? 0) + 1)
    if (nurPr !== null && n !== nurPr) continue
    ausgabe.push(`#${n}`, ...e.zeilen.map((t) => `  ${t}`), `  Urteil: ${e.urteil}`, '')
  }
  if (nurPr !== null && !prs.has(nurPr)) ausgabe.push(`#${nurPr}: im Log nicht genannt`)
  ausgabe.push(`${prs.size} PRs: ${[...zaehl].map(([w, c]) => `${c} ${w}`).join(', ') || 'keine'}`)
  if (unbekannt.length > 0) ausgabe.push(`⚠ WARNUNG: unbekannte Präfixe vor #<Nummer> (nicht in GRUNDZEILEN/BEGLEITZEILEN): ${unbekannt.join(', ')}`)
  return ausgabe.join('\n')
}

/** `gh api <args>` über die übergebene Ausführung (Attrappe im Test). */
export function ghMit(ausfuehren, args) {
  return ausfuehren('gh', ['api', ...args], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024, windowsHide: true })
}

/** Holt das Job-Log eines Laufs (REST); ohne ID (null) den letzten abgeschlossenen Lauf von nacht-merger.yml. */
export function holeLog(laufId, aufruf) {
  let id = laufId
  if (id === null) {
    const liste = JSON.parse(aufruf([`repos/${REPO}/actions/workflows/${WORKFLOW}/runs?status=completed&per_page=1`]))
    id = liste.workflow_runs?.[0]?.id
    if (id === undefined) throw new Error('kein abgeschlossener Lauf gefunden')
  }
  const jobs = JSON.parse(aufruf([`repos/${REPO}/actions/runs/${id}/jobs?per_page=100`])).jobs
  if (!Array.isArray(jobs) || jobs.length === 0) throw new Error(`Lauf ${id} hat keinen Job`)
  return aufruf(['--allow-escape-sequences', `repos/${REPO}/actions/jobs/${jobs[0].id}/logs`])
}

/** Log laden: aus `--datei` (über `lese`) oder per REST (über `aufruf`). */
export function ladeLog(opt, aufruf, lese) {
  return opt.datei === null ? holeLog(opt.lauf, aufruf) : lese(opt.datei)
}

export function leseArgumente(argv) {
  const opt = { lauf: null, datei: null, pr: null }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--datei') opt.datei = argv[++i]
    else if (argv[i] === '--pr') opt.pr = Number(argv[++i])
    else if (/^\d+$/.test(argv[i])) opt.lauf = argv[i]
    else throw new Error(`unbekanntes Argument ${argv[i]}`)
  }
  if (opt.pr !== null && !Number.isInteger(opt.pr)) throw new Error('--pr braucht eine Nummer')
  if (opt.datei === undefined) throw new Error('--datei braucht einen Pfad')
  return opt
}

export const ersteZeile = (e) => String(e.message).split('\n')[0]

/** Echtes `gh`; nur der Prozess-Test setzt MERGER_LAUF_GH_SKRIPT und lässt stattdessen ein Node-Skript als Attrappe antworten. */
const ausfuehren = (programm, args, optionen) => {
  const attrappe = process.env.MERGER_LAUF_GH_SKRIPT
  return attrappe ? execFileSync(process.execPath, [attrappe, ...args], optionen) : execFileSync(programm, args, optionen)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opt = leseArgumente(process.argv.slice(2))
    const log = ladeLog(opt, (args) => ghMit(ausfuehren, args), (pfad) => readFileSync(pfad, 'utf8'))
    console.log(formatiere(gruppiere(log), opt.pr))
  } catch (e) {
    console.error(`merger-lauf-je-pr: ${ersteZeile(e)}`)
    process.exit(1)
  }
}
