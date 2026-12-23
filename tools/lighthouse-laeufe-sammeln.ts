/**
 * Baut die Läufe-Tabelle für den TBT-Drift-Wächter aus den Job-Protokollen (Q7f). Die Läufe liegen nur dort: PR-Kette (`pr-pruefung.yml`, Teil
 * „Lighthouse“) und Nachlauf (`nachlauf.yml`, Job „Budgets“) schreiben keine Artefakte. Zustandslos: jeder Aufruf liest die Protokolle der
 * letzten `--tage` Tage neu (GitHub hält Protokolle 90 Tage) und schreibt die ganze Tabelle; es gibt nichts fortzuschreiben und nichts zu committen.
 *
 *   npx tsx tools/lighthouse-laeufe-sammeln.ts --tage 14 --ausgabe <tabelle.tsv> [--max 600]
 *   npx tsx pipeline/check-tbt-drift.ts <tabelle.tsv>        (Exit 1 bei Drift „fehler“)
 *
 * Die Logik (Protokoll → Zeile, Zeilen → Tabelle) steht in `pipeline/lib/lighthouse-laeufe.ts`, getestet in `pipeline/check-lighthouse-laeufe.ts`;
 * hier nur der Abruf (`gh api`, Lese-Rechte auf Actions, nur GET). Kein Test: Netzabruf.
 */
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { leseLog, zuTsv, type LogLauf } from '../pipeline/lib/lighthouse-laeufe.ts'

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const QUELLEN = [
  { workflow: 'nachlauf.yml', art: 'Nachlauf', job: /Budgets/ },
  { workflow: 'pr-pruefung.yml', art: 'PR-Kette', job: /Lighthouse/ },
]

const arg = (name: string, vorgabe: string): string => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : vorgabe
}

/** `AK_GH_SKRIPT`: Node-Skript statt `gh` (Test mit Attrappe, `tools/lighthouse-laeufe-sammeln.test.mjs`; plattformgleich, ohne ausführbare Attrappe). */
const GH_SKRIPT = process.env.AK_GH_SKRIPT
const gh = (...args: string[]): string =>
  execFileSync(GH_SKRIPT ? process.execPath : 'gh', GH_SKRIPT ? [GH_SKRIPT, 'api', ...args] : ['api', ...args], { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024, windowsHide: true })

/** Alle Einträge `feld` einer paginierten GitHub-Liste, höchstens `max`. */
function liste<T>(pfad: string, feld: string, max: number): T[] {
  const aus: T[] = []
  for (let seite = 1; aus.length < max; seite++) {
    const teil = JSON.parse(gh(`${pfad}${pfad.includes('?') ? '&' : '?'}per_page=100&page=${seite}`))[feld] as T[]
    aus.push(...teil)
    if (teil.length < 100) break
  }
  return aus.slice(0, max)
}

function laeufeVon(q: (typeof QUELLEN)[number], seit: string, max: number): LogLauf[] {
  const aus: LogLauf[] = []
  for (const run of liste<{ id: number }>(`repos/${REPO}/actions/workflows/${q.workflow}/runs?created=>=${seit}`, 'workflow_runs', max)) {
    for (const job of liste<{ id: number; name: string }>(`repos/${REPO}/actions/runs/${run.id}/jobs`, 'jobs', 500).filter((j) => q.job.test(j.name))) {
      const lauf = leseLog(gh('--allow-escape-sequences', `repos/${REPO}/actions/jobs/${job.id}/logs`), String(run.id), q.art)
      if (lauf) aus.push(lauf)
    }
  }
  return aus
}

const tage = Number(arg('tage', '14'))
const max = Number(arg('max', '600'))
const seit = new Date(Date.now() - tage * 86_400_000).toISOString().slice(0, 10) // uhr-echt: Abruf echter Läufe bis jetzt
const alle = QUELLEN.flatMap((q) => laeufeVon(q, seit, max))
const datei = arg('ausgabe', '')
if (!datei) {
  console.error('--ausgabe <datei.tsv> fehlt')
  process.exit(2)
}
writeFileSync(datei, zuTsv(alle))
console.log(`${alle.length} Läufe seit ${seit} in ${datei}`)
