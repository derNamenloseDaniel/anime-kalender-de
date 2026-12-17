/**
 * Messdauern für die Teilung von `tests-alle` und `check:logic` (17.12.2026, `tools/tests-teil.mjs`): liest die Logs der Teiljobs Logik 1/2 und Workflows 1/2
 * aus den letzten grünen Läufen der PR-Prüfkette und schreibt den Median je Name nach `tools/pruef-dauern.json` (nur Werte ab 1 s; kürzere gelten als 1 s).
 * Eine veraltete Tabelle verschiebt nur die Gewichte der Teile, nie ihre Vollständigkeit; auffrischen, wenn ein Teiljob deutlich länger läuft als sein Partner.
 *
 *   node tools/pruef-dauern.mjs [läufe]     Standard 6 Läufe; braucht `gh` mit Lesezugriff auf Actions.
 *
 * Quellen im Log: `[tests-alle] tools/<test> (<s> s)` je Test; `check:logic Dauern: {…}` (alle Prüfungen, seit 17.12.2026), sonst die Spitzenreiter
 * `check:logic Dauer: <s> s  <datei>`.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const JOBS = ['Kette – Logik 1', 'Kette – Logik 2', 'Kette – Workflows', 'Kette – Workflows 2']
export const AB = 1

/** Testname wie in `findeTests`: `tools/x.test.mjs` → `x.test.mjs`, `tools/../.claude/hooks/y` → `../.claude/hooks/y`. */
export const testName = (pfad) => pfad.replace(/^tools\//, '')

/** Alle Messwerte eines Logs: `{ tests: {name: [s]}, logik: {datei: [s]} }` (zum Zusammenführen mehrerer Logs). */
export function werteAusLog(text, ziel = { tests: {}, logik: {} }) {
  const dazu = (art, name, s) => {
    if (Number.isFinite(s)) (ziel[art][name] ||= []).push(s)
  }
  for (const m of text.matchAll(/\[tests-alle\] (\S+) \(([\d.]+) s\)/g)) dazu('tests', testName(m[1]), Number(m[2]))
  const voll = [...text.matchAll(/check:logic Dauern: (\{.*\})\s*$/gm)]
  if (voll.length) {
    for (const m of voll) {
      try {
        for (const [datei, s] of Object.entries(JSON.parse(m[1]))) dazu('logik', datei, Number(s))
      } catch {
        // kaputte Zeile: zählt nicht
      }
    }
  } else {
    for (const m of text.matchAll(/check:logic Dauer:\s+([\d.]+) s {2}(\S+)\s*$/gm)) dazu('logik', m[2], Number(m[1]))
  }
  return ziel
}

const median = (a) => {
  const s = [...a].sort((x, y) => x - y)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

/** Tabelle aus gesammelten Werten: Median je Name, auf 0,1 s gerundet, nur ab `AB` Sekunden, längste zuerst. */
export function tabelle(werte) {
  const art = (o) =>
    Object.fromEntries(
      Object.entries(o)
        .map(([k, v]) => [k, Math.round(median(v) * 10) / 10])
        .filter(([, s]) => s >= AB)
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
    )
  return { tests: art(werte.tests), logik: art(werte.logik) }
}

/** Die Zeile für die CI: alle Dauern einer Teilmenge als ein JSON (`check-logic-alle.mjs`), nur gelaufene, auf 0,1 s gerundet. */
export function dauernZeile(name, namen, sekunden) {
  const werte = Object.fromEntries(namen.map((n, i) => [n, sekunden[i]]).filter(([, s]) => typeof s === 'number').map(([n, s]) => [n, Math.round(s * 10) / 10]))
  return `${name} Dauern: ${JSON.stringify(werte)}`
}

function main(anzahl) {
  const repo = process.env.GH_REPO ?? 'derNamenloseDaniel/anime-kalender-de'
  const gh = (pfad) => execFileSync('gh', ['api', pfad], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120_000 })
  const laeufe = JSON.parse(gh(`repos/${repo}/actions/workflows/pr-pruefung.yml/runs?status=success&per_page=50`)).workflow_runs
  const werte = { tests: {}, logik: {} }
  let gelesen = 0
  for (const lauf of laeufe) {
    if (gelesen >= anzahl) break
    const jobs = JSON.parse(gh(`repos/${repo}/actions/runs/${lauf.id}/jobs?per_page=100`)).jobs.filter((j) => JOBS.includes(j.name) && j.conclusion === 'success')
    if (jobs.length !== JOBS.length) continue
    for (const j of jobs) werteAusLog(gh(`repos/${repo}/actions/jobs/${j.id}/logs`), werte)
    gelesen += 1
  }
  if (gelesen === 0) throw new Error('kein grüner Lauf mit allen vier Teiljobs gefunden')
  const t = tabelle(werte)
  writeFileSync(join(import.meta.dirname, 'pruef-dauern.json'), `${JSON.stringify({ quelle: `${gelesen} grüne Läufe der PR-Prüfkette`, ...t }, null, 1)}\n`)
  console.log(`pruef-dauern: ${gelesen} Läufe, ${Object.keys(t.tests).length} Tests und ${Object.keys(t.logik).length} Prüfungen ab ${AB} s geschrieben.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(Number(process.argv[2] ?? 6))
