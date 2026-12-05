// Wächter gegen `/jobs`-Abrufe ohne per_page (PR 6032): Scanner an Fixtures, dann über den echten Quelltext des Repos.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jobsOhnePerPage } from './jobs-seite-wache.mjs'

// Scanner
assert.deepEqual(jobsOhnePerPage('gh(`repos/${r}/actions/runs/${id}/jobs`)'), [1], 'Adresse ohne Abfrage')
assert.deepEqual(jobsOhnePerPage("w.api(`repos/${repo}/actions/runs/${id}/jobs?per_page=100`)"), [], 'mit per_page')
assert.deepEqual(jobsOhnePerPage('gh api "repos/$repo/actions/runs/12/jobs" --jq x'), [1], 'Shell, Anführungszeichen dahinter')
assert.deepEqual(jobsOhnePerPage('a\n`repos/x/actions/runs/${id}/jobs?filter=latest`\nb'), [2], 'andere Abfrage ohne per_page, Zeile 2')
assert.deepEqual(jobsOhnePerPage('`repos/x/actions/runs/${id}/jobs?filter=latest&per_page=100`'), [], 'per_page nach anderer Abfrage')
assert.deepEqual(jobsOhnePerPage('`repos/x/actions/jobs/${id}/logs`'), [], 'Job-Log ist kein Listenabruf')
assert.deepEqual(jobsOhnePerPage('`repos/x/actions/runs/${id}/jobs/${j}/logs`'), [], 'einzelner Job ist kein Listenabruf')
assert.deepEqual(jobsOhnePerPage('`repos/x/actions/runs/${id}/jobs`\n`repos/x/actions/runs/${id}/jobs`'), [1, 2], 'jede Zeile einzeln')

// Repo: bekannte Altlasten (nur sinken lassen). Beide lesen Läufe mit wenigen Jobs; Folgepunkt aus PR „Job-Abrufe mit per_page=100“.
const BEKANNT_OFFEN = {
  'tools/deploy-aus-build.mjs': 'liest die PR-Prüfkette (31 Jobs): eigener Fix mit Test, Folgepunkt',
  'tools/sammler-basis.sh': 'liest bestand-bauen.yml, wenige Jobs; Folgepunkt',
  'tools/lighthouse-laeufe-sammeln.ts': 'kein Fehler: `liste()` hängt per_page=100&page=N selbst an und blättert (Zeile 33–41)',
}
const wurzel = fileURLToPath(new URL('..', import.meta.url))
const ENDUNG = /\.(mjs|cjs|js|ts|sh|yml)$/
const AUSGENOMMEN = /\.test\.|attrappe|kulisse|jobs-seite-wache\.mjs$/
const gefunden = {}
for (const ordner of ['tools', 'pipeline', 'worker', 'shared', '.github']) {
  for (const rel of readdirSync(join(wurzel, ordner), { recursive: true })) {
    const pfad = `${ordner}/${String(rel).replaceAll('\\', '/')}`
    if (!ENDUNG.test(pfad) || AUSGENOMMEN.test(pfad) || pfad.includes('node_modules')) continue
    const zeilen = jobsOhnePerPage(readFileSync(join(wurzel, pfad), 'utf8'))
    if (zeilen.length) gefunden[pfad] = zeilen
  }
}
const neu = Object.keys(gefunden).filter((p) => !(p in BEKANNT_OFFEN))
assert.deepEqual(neu.map((p) => `${p}:${gefunden[p].join(',')}`), [], 'Job-Abruf ohne ?per_page=100 (liefert nur 30 Jobs, PR 6032)')
const erledigt = Object.keys(BEKANNT_OFFEN).filter((p) => !(p in gefunden))
assert.deepEqual(erledigt, [], 'in BEKANNT_OFFEN gestrichen werden, sobald die Stelle per_page trägt')

console.log(`jobs-seite-wache: Scanner und ${Object.keys(gefunden).length} bekannte offene Stellen geprüft`)
