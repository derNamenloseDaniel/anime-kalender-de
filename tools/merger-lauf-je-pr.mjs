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
 * Die Präfixliste steht in `PRAEFIXE`; tools/merger-lauf-je-pr.test.mjs hält sie gegen die Quelle (tools/nacht-merger*.mjs) synchron.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const WORKFLOW = 'nacht-merger.yml'

/** Präfix → Rolle. `grund`: bestimmt das Urteil (`urteil`; bei ÜBERSPRUNGEN durch andere Präfixe steht das Präfix im Grund); `info`: begleitet nur. */
export const PRAEFIXE = {
  GEMERGT: { art: 'grund', urteil: 'GEMERGT' },
  NACHGEZOGEN: { art: 'grund', urteil: 'NACHGEZOGEN' },
  ÜBERSPRUNGEN: { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'NACHZUG WARTET': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'NACHZUG RIEGEL': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'NACHZUG FEHLGESCHLAGEN': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'KETTE FEHLT': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'URTEIL FEHLT': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'ÜBERNAHME WARTET': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'ÜBERNAHME RIEGEL': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'ÜBERNAHME FEHLGESCHLAGEN': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'VORGÄNGER-PRÜFUNG FEHLGESCHLAGEN': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'MERGE FEHLGESCHLAGEN': { art: 'grund', urteil: 'ÜBERSPRUNGEN' },
  'WÜRDE MERGEN': { art: 'grund', urteil: 'TROCKENLAUF' },
  'WÜRDE NACHZIEHEN': { art: 'grund', urteil: 'TROCKENLAUF' },
  'WÜRDE ÜBERNAHME ANSTOSSEN': { art: 'grund', urteil: 'TROCKENLAUF' },
  ZEIT: { art: 'info' },
  EREIGNIS: { art: 'info' },
  'NACHPRÜFUNG OFFEN': { art: 'info' },
  'NACHPRÜFUNG-LABEL FEHLGESCHLAGEN': { art: 'info' },
  'MERGER-LABEL FEHLGESCHLAGEN': { art: 'info' },
  'ÜBERNAHME ANGESTOSSEN': { art: 'info' },
  'KONFLIKT-ALARM': { art: 'info' },
  'KONFLIKT-ALARM ENDE': { art: 'info' },
}

const ZEITSTEMPEL = /^﻿?\d{4}-\d\d-\d\dT[\d:.]+Z /
const NUMMER = /(?<![#\w])#(\d+)\b/g
/** Unbekanntes Präfix: Großbuchstabenwörter direkt vor `#<Nummer>` am Zeilenanfang. */
const UNBEKANNT = /^([A-ZÄÖÜ][A-ZÄÖÜ-]*(?: [A-ZÄÖÜ][A-ZÄÖÜ-]*)*) #\d+/

/** Zerlegt eine Logzeile: { text, subjekt, praefix, nummern }; ohne `#<Nummer>` null. */
export function zerlegeZeile(roh) {
  const text = roh.replace(ZEITSTEMPEL, '').replace(/\r$/, '')
  if (text.startsWith('##[')) return null
  const nummern = [...text.matchAll(NUMMER)].map((m) => Number(m[1]))
  if (nummern.length === 0) return null
  for (const p of Object.keys(PRAEFIXE)) {
    const m = text.startsWith(`${p} #`) ? /^#(\d+)/.exec(text.slice(p.length + 1)) : null
    if (m) return { text, praefix: p, subjekt: Number(m[1]), nummern }
  }
  const u = UNBEKANNT.exec(text)
  return { text, praefix: null, unbekannt: u === null ? null : u[1], subjekt: null, nummern }
}

function urteilVon(grundzeile) {
  if (grundzeile === null) return 'ohne Grundzeile'
  const { urteil } = PRAEFIXE[grundzeile.praefix]
  if (urteil === 'GEMERGT' || urteil === 'NACHGEZOGEN') return urteil
  const rest = grundzeile.text.slice(grundzeile.praefix.length).replace(/^ #\d+:? ?/, '')
  const grund = urteil === 'ÜBERSPRUNGEN' && grundzeile.praefix !== 'ÜBERSPRUNGEN' ? `${grundzeile.praefix}: ${rest}` : rest
  return `${urteil} (${grund})`
}

/** Gruppiert ein Log je PR. Rückgabe { prs: Map<Nummer, { zeilen, urteil }>, unbekannt: string[] }, Schlüssel nach erster Nennung im Log. */
export function gruppiere(logText) {
  const prs = new Map()
  const unbekannt = new Set()
  const grund = new Map()
  for (const roh of logText.split('\n')) {
    const z = zerlegeZeile(roh)
    if (z === null) continue
    if (z.unbekannt) unbekannt.add(z.unbekannt)
    for (const n of new Set(z.nummern)) {
      if (!prs.has(n)) prs.set(n, { zeilen: [], urteil: '' })
      prs.get(n).zeilen.push(z.text)
    }
    if (z.praefix !== null && PRAEFIXE[z.praefix].art === 'grund') grund.set(z.subjekt, z)
  }
  for (const [n, e] of prs) e.urteil = urteilVon(grund.get(n) ?? null)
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
  if (unbekannt.length > 0) ausgabe.push(`⚠ WARNUNG: unbekannte Präfixe vor #<Nummer> (nicht in PRAEFIXE): ${unbekannt.join(', ')}`)
  return ausgabe.join('\n')
}

function gh(args) {
  return execFileSync('gh', ['api', ...args], { encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024, windowsHide: true })
}

/** Holt das Job-Log eines Laufs (REST); ohne ID den letzten abgeschlossenen Lauf von nacht-merger.yml. */
export function holeLog(laufId = null, aufruf = gh) {
  let id = laufId
  if (id === null) {
    const liste = JSON.parse(aufruf([`repos/${REPO}/actions/workflows/${WORKFLOW}/runs?status=completed&per_page=1`]))
    id = liste.workflow_runs?.[0]?.id
    if (id === undefined) throw new Error('kein abgeschlossener Lauf gefunden')
  }
  const jobs = JSON.parse(aufruf([`repos/${REPO}/actions/runs/${id}/jobs`])).jobs
  if (!Array.isArray(jobs) || jobs.length === 0) throw new Error(`Lauf ${id} hat keinen Job`)
  return aufruf([`repos/${REPO}/actions/jobs/${jobs[0].id}/logs`])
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const opt = leseArgumente(process.argv.slice(2))
    const log = opt.datei === null ? holeLog(opt.lauf) : readFileSync(opt.datei, 'utf8')
    console.log(formatiere(gruppiere(log), opt.pr))
  } catch (e) {
    console.error(`merger-lauf-je-pr: ${String(e.message).split('\n')[0]}`)
    process.exit(1)
  }
}
