/**
 * Test zu `tools/lighthouse-laeufe-sammeln.ts` (Q7f): Das Werkzeug läuft als Prozess gegen eine `gh`-Attrappe (Node-Skript über `AK_GH_SKRIPT`,
 * kein Netz). Die Attrappe kennt zwei Workflows mit je zwei Läufen, Jobs mit und ohne passenden Namen und Protokolle mit und ohne Tabelle;
 * jede andere Anfrage (zum Beispiel eine zweite Seite der Liste) endet mit Exit 1. Die Zeilenlogik prüft `pipeline/check-lighthouse-laeufe.ts`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WURZEL = fileURLToPath(new URL('..', import.meta.url))
const REPO = 'repos/derNamenloseDaniel/anime-kalender-de'
const dir = mkdtempSync(join(tmpdir(), 'lh-sammeln-'))

const KOPF = '| Seite | lcp | cls | tbt | bytes | performance | accessibility | best-practices | seo | benchmark |'
const zeile = (uhr, text) => `2026-12-04T${uhr}Z ${text}`
const protokoll = (uhr, kalenderTbt, benchmark) =>
  [
    zeile(uhr, '### Lighthouse mobil (pr, Median aus 3 Läufen, lighthouse@13.6.0)'),
    zeile('22:00:00.0000001', KOPF),
    zeile('22:00:00.0000002', '|---|---|---|---|---|---|---|---|---|---|'),
    zeile('22:00:00.0000003', `| Kalender | 934 (≤ 2500) | 0.001 (≤ 0.1) | ${kalenderTbt} (≤ 260) | 406 KB (≤ 781 KB) | 97 (≥ 92) | 100 (≥ 96) | 100 (≥ 96) | 100 (≥ 100) | ${benchmark} |`),
    zeile('22:00:00.0000004', ''),
  ].join('\n')

// Pfad (ohne Abfrage) und Seite → Antwort. Die Attrappe schreibt Nachlauf-Läufe in der Reihenfolge 12, 11 (neuester zuerst).
const ANTWORTEN = {
  'actions/workflows/nachlauf.yml/runs': { workflow_runs: [{ id: 12 }, { id: 11 }] },
  'actions/workflows/pr-pruefung.yml/runs': { workflow_runs: [{ id: 21 }] },
  'actions/runs/11/jobs': { jobs: [{ id: 111, name: 'Nachlauf – Budgets' }, { id: 112, name: 'Nachlauf – Tests' }] },
  'actions/runs/12/jobs': { jobs: [{ id: 121, name: 'Nachlauf – Budgets' }] },
  'actions/runs/21/jobs': { jobs: [{ id: 211, name: 'PR-Aussehen – Lighthouse' }, { id: 212, name: 'PR-Aussehen – Panel' }] },
}
const LOGS = {
  111: protokoll('22:10:00.0000000', 150, 2400),
  112: protokoll('22:11:00.0000000', 999, 2400), // Job „Tests“ darf nicht gelesen werden
  121: '2026-12-04T22:12:00.0000000Z Lauf abgebrochen, keine Tabelle\n',
  211: protokoll('22:05:00.0000000', 180, 3600),
  212: protokoll('22:06:00.0000000', 888, 3600), // Teil „Panel“ darf nicht gelesen werden
}
const attrappe = join(dir, 'gh-attrappe.mjs')
writeFileSync(
  attrappe,
  `const [api, ...rest] = process.argv.slice(2)
const pfad = rest.at(-1)
const ANTWORTEN = ${JSON.stringify(ANTWORTEN)}
const LOGS = ${JSON.stringify(LOGS)}
const m = /^${REPO.replace(/\//g, '\\/')}\\/(.+?)(?:\\?(.*))?$/.exec(pfad ?? '')
const abfrage = new URLSearchParams(m?.[2] ?? '')
const log = /^actions\\/jobs\\/(\\d+)\\/logs$/.exec(m?.[1] ?? '')
if (api === 'api' && log && rest[0] === '--allow-escape-sequences' && LOGS[log[1]]) process.stdout.write(LOGS[log[1]])
else if (api === 'api' && m && ANTWORTEN[m[1]] && abfrage.get('page') === '1' && abfrage.get('per_page') === '100') process.stdout.write(JSON.stringify(ANTWORTEN[m[1]]))
else { process.stderr.write('unerwartet: ' + pfad + '\\n'); process.exit(1) }
`,
)

function lauf(...args) {
  const ziel = join(dir, 'tabelle.tsv')
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(WURZEL, 'tools/lighthouse-laeufe-sammeln.ts'), ...args.map((a) => (a === '<ziel>' ? ziel : a))], {
    cwd: WURZEL,
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
    env: { ...process.env, AK_GH_SKRIPT: attrappe },
  })
  let tsv = null
  if (existsSync(ziel)) {
    tsv = readFileSync(ziel, 'utf8')
    rmSync(ziel)
  }
  return { status: r.status, aus: r.stdout, fehl: r.stderr, tsv }
}

try {
  const KOPFZEILE = 'Lauf\tZeit (UTC)\tArt\tbenchmark\tKalender TBT/Perf'
  // Ohne Grenzen: beide Workflows, nur Jobs mit passendem Namen, Protokoll ohne Tabelle fällt weg, Tabelle nach Zeit sortiert.
  const a = lauf('--ausgabe', '<ziel>')
  assert.equal(a.status, 0, a.fehl)
  assert.equal(a.tsv, `${KOPFZEILE}\n21\t2026-12-04 22:05\tPR-Kette\t3600\t180/97\n11\t2026-12-04 22:10\tNachlauf\t2400\t150/97\n`)
  assert.match(a.aus, /^2 Läufe seit \d{4}-\d{2}-\d{2} in /)

  // --max 1: nur der erste Lauf je Workflow (Nachlauf 12 ohne Tabelle, PR-Kette 21).
  const b = lauf('--max', '1', '--ausgabe', '<ziel>')
  assert.equal(b.status, 0, b.fehl)
  assert.equal(b.tsv, `${KOPFZEILE}\n21\t2026-12-04 22:05\tPR-Kette\t3600\t180/97\n`)
  assert.match(b.aus, /^1 Läufe seit /)

  // --tage steuert das Datum der Abfrage (die Attrappe nimmt jedes Datum); ohne --ausgabe: Exit 2, keine Datei.
  const c = lauf('--tage', '3', '--ausgabe', '<ziel>')
  assert.equal(c.status, 0, c.fehl)
  assert.equal(c.tsv?.split('\n').length, 4)
  const datum = (s) => /seit (\d{4}-\d{2}-\d{2}) in/.exec(s)?.[1]
  assert.ok(datum(a.aus) && datum(c.aus) && datum(a.aus) < datum(c.aus), `14 Tage zurück (${datum(a.aus)}) liegt vor 3 Tagen zurück (${datum(c.aus)})`)
  const d = lauf('--tage', '3')
  assert.equal(d.status, 2)
  assert.equal(d.tsv, null)
  assert.match(d.fehl, /--ausgabe <datei\.tsv> fehlt/)
  console.log('lighthouse-laeufe-sammeln: ok')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
