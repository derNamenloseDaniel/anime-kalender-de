/**
 * Test zu .github/workflows/nacht-merger.yml: Auslöser, Rechte, Token-Weiche und ob der Schritt das Werkzeug wirklich mit den
 * richtigen Argumenten startet. Der run-Block läuft in bash mit einem Ersatz-`node`, der nur seine Argumente aufschreibt.
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { workflowOhneZweitversuch } from './checkout-zweitversuch.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const wf = workflowOhneZweitversuch(parse(readFileSync(join(wurzel, '.github/workflows/nacht-merger.yml'), 'utf8')))
const job = wf.jobs.mergen
const schritt = job.steps.find((s) => s.name === 'Freigegebene PRs mergen')

pruefe('Auslöser workflow_dispatch (Wecker) und workflow_run (Ereignis, 08.12.2026)', JSON.stringify(Object.keys(wf.on)) === '["workflow_dispatch","workflow_run"]')
pruefe('Eingaben trocken und hoechstens, Vorgabe 3', wf.on.workflow_dispatch.inputs.trocken.default === false && wf.on.workflow_dispatch.inputs.hoechstens.default === '3')
// 10.12.2026 (1823 Läufe/Tag): Kette und Nachtrag-Workflow enden ohne Urteil, der Merger kann dann nichts tun; sie starten den Prüfer, dessen Ende zählt.
pruefe('workflow_run: genau der Prüfer, nur completed', JSON.stringify(wf.on.workflow_run) === '{"workflows":["PR-Prüfer"],"types":["completed"]}', JSON.stringify(wf.on.workflow_run))
// Die Namen müssen die echten `name:` der Workflow-Dateien sein, sonst löst GitHub still nie aus
const namen = new Set(readdirSync(join(wurzel, '.github/workflows')).filter((d) => /\.ya?ml$/.test(d)).map((d) => parse(readFileSync(join(wurzel, '.github/workflows', d), 'utf8'))?.name))
for (const n of wf.on.workflow_run.workflows) pruefe(`workflow_run: „${n}“ ist ein echter Workflow-Name`, namen.has(n))
const BEDINGUNG = "github.event_name == 'workflow_dispatch' || github.event.workflow_run.conclusion == 'success'"
pruefe('Job läuft nur bei Dispatch oder success', job.if === BEDINGUNG, job.if)
pruefe('GITHUB_TOKEN nur lesend', JSON.stringify(wf.permissions) === '{"contents":"read","pull-requests":"read","actions":"read"}')
pruefe('genau ein Job mit Frist unter 30 Minuten', Object.keys(wf.jobs).join() === 'mergen' && job['timeout-minutes'] > 0 && job['timeout-minutes'] <= 20)
pruefe('Läufe stoßen sich nicht an', wf.concurrency.group === `\${{ (${BEDINGUNG}) && 'nacht-merger' || format('nacht-merger-leer-{0}', github.run_id) }}` && wf.concurrency['cancel-in-progress'] === false, wf.concurrency.group)

/**
 * Kleiner Auswerter für genau die Ausdrücke oben (GitHub-Ausdruckssprache: `==` auf Zeichenketten, `||`, `&&`, Klammern, format) gegen ein Ereignis:
 * belegt die Bedeutung, nicht nur den Wortlaut. Unbekannte Bausteine werfen.
 */
function werte(ausdruck, ereignis) {
  const kontext = { 'github.event_name': ereignis.name, 'github.event.workflow_run.conclusion': ereignis.conclusion ?? null, 'github.run_id': '4711' }
  const js = ausdruck
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/format\('nacht-merger-leer-\{0\}', github\.run_id\)/g, "'nacht-merger-leer-4711'")
    .replace(/github(\.[a-z_]+)+/g, (m) => {
      if (!(m in kontext)) throw new Error(`unbekannt: ${m}`)
      return JSON.stringify(kontext[m])
    })
  if (/[^'\w\s=|&()".-]/.test(js.replace(/'[^']*'/g, ''))) throw new Error(`unerwartet: ${js}`)
  return Function(`return (${js.replaceAll('==', '===')})`)()
}
const FAELLE = [
  { e: { name: 'workflow_dispatch' }, laeuft: true },
  { e: { name: 'workflow_run', conclusion: 'success' }, laeuft: true },
  { e: { name: 'workflow_run', conclusion: 'failure' }, laeuft: false },
  { e: { name: 'workflow_run', conclusion: 'cancelled' }, laeuft: false },
  { e: { name: 'workflow_run', conclusion: 'skipped' }, laeuft: false },
]
for (const { e, laeuft } of FAELLE) {
  const name = `${e.name}${e.conclusion ? `/${e.conclusion}` : ''}`
  pruefe(`Bedingung ${name}: Job ${laeuft ? 'läuft' : 'übersprungen'}`, werte(job.if, e) === laeuft)
  // Wer nicht arbeitet, darf keinen wartenden Lauf der Gruppe verdrängen (GitHub hält je Gruppe nur einen wartenden)
  pruefe(`Gruppe ${name}: ${laeuft ? 'nacht-merger' : 'eigene'}`, werte(wf.concurrency.group, e) === (laeuft ? 'nacht-merger' : 'nacht-merger-leer-4711'))
}
pruefe('Schritte: Checkout ohne gespeichertes Token, dann der Merge-Schritt', job.steps.length === 2 && job.steps[0].uses === 'actions/checkout@v4' && job.steps[0].with['persist-credentials'] === false && job.steps[0].with['fetch-depth'] === undefined)
pruefe('Token: Secret, sonst GITHUB_TOKEN', schritt.env.GH_TOKEN === '${{ secrets.NACHT_MERGER_TOKEN || secrets.GITHUB_TOKEN }}')
pruefe('Merge-Token-Weiche liest das Secret', schritt.env.MERGER_TOKEN_DA === "${{ secrets.NACHT_MERGER_TOKEN != '' }}")
pruefe('gh löst {owner}/{repo} über GH_REPO auf (Checkout-unabhängig)', schritt.env.GH_REPO === '${{ github.repository }}' && schritt.env.GITHUB_REPOSITORY === '${{ github.repository }}')
pruefe('Eingaben kommen nur über env', schritt.env.TROCKEN === '${{ inputs.trocken }}' && schritt.env.HOECHSTENS === "${{ inputs.hoechstens || '3' }}" && !schritt.run.includes('${{'))
// Ereignis-Lauf (10.12.2026): `ereignisAus` in nacht-merger-ereignis.mjs liest genau diese vier Namen; Prüfer über display_title (run-name „PR-Prüfer #<PR> <sha>“)
pruefe('Ereignis: Art, Kopf-SHA, Zweig und Laufname des auslösenden Laufs über env', schritt.env.MERGER_EREIGNIS === '${{ github.event_name }}' && schritt.env.EREIGNIS_SHA === '${{ github.event.workflow_run.head_sha }}' && schritt.env.EREIGNIS_ZWEIG === '${{ github.event.workflow_run.head_branch }}' && schritt.env.EREIGNIS_TITEL === '${{ github.event.workflow_run.display_title }}')
{
  const quelle = readFileSync(join(wurzel, 'tools/nacht-merger-ereignis.mjs'), 'utf8')
  pruefe('Ereignis: die Namen stehen so im Werkzeug', ['MERGER_EREIGNIS', 'EREIGNIS_SHA', 'EREIGNIS_ZWEIG', 'EREIGNIS_TITEL'].every((n) => quelle.includes(`env.${n}`)) && quelle.includes("!== 'workflow_run'"))
  const pruefer = readFileSync(join(wurzel, '.github/workflows/pr-pruefer.yml'), 'utf8')
  pruefe('Ereignis: der Laufname des Prüfers hat die Form, die zielPr liest', pruefer.includes("run-name: 'PR-Prüfer #${{ inputs.pr }} ${{ inputs.sha }}'"))
}

const ordner = mkdtempSync(join(tmpdir(), 'nacht-merger-wf-'))
const aufruf = join(ordner, 'aufruf.txt')
writeFileSync(join(ordner, 'node'), `#!/bin/sh\necho "$@" >> "${aufruf.replaceAll('\\', '/')}"\n`)
chmodSync(join(ordner, 'node'), 0o755)
function fahre(env) {
  rmSync(aufruf, { force: true })
  const r = spawnSync('bash', ['-c', schritt.run], {
    encoding: 'utf8',
    timeout: 60_000,
    windowsHide: true,
    env: { PATH: `${ordner.replaceAll('\\', '/')}:${process.env.PATH}`, ...env },
  })
  let gestartet = ''
  try {
    gestartet = readFileSync(aufruf, 'utf8').trim()
  } catch {
    gestartet = '(nicht gestartet)'
  }
  return { exit: r.status, gestartet, aus: r.stdout }
}

const mitToken = fahre({ MERGER_TOKEN_DA: 'true', TROCKEN: 'false', HOECHSTENS: '3' })
pruefe('mit Token: echter Lauf mit Riegel 3', mitToken.exit === 0 && mitToken.gestartet === 'tools/nacht-merger.mjs --hoechstens 3', mitToken.gestartet)
// workflow_run hat keine Eingaben: TROCKEN leer, HOECHSTENS aus der Vorgabe im Ausdruck -> echter Lauf wie beim Wecker
const ereignis = fahre({ MERGER_TOKEN_DA: 'true', TROCKEN: '', HOECHSTENS: '3' })
pruefe('workflow_run (ohne Eingaben): echter Lauf mit Riegel 3', ereignis.exit === 0 && ereignis.gestartet === 'tools/nacht-merger.mjs --hoechstens 3', ereignis.gestartet)
const handTrocken = fahre({ MERGER_TOKEN_DA: 'true', TROCKEN: 'true', HOECHSTENS: '5' })
pruefe('mit Token, Eingabe trocken: Trockenlauf, Riegel 5', handTrocken.gestartet === 'tools/nacht-merger.mjs --hoechstens 5 --trocken', handTrocken.gestartet)
const ohneToken = fahre({ MERGER_TOKEN_DA: 'false', TROCKEN: '', HOECHSTENS: '3' })
pruefe('ohne Token: Trockenlauf mit Hinweis', ohneToken.gestartet === 'tools/nacht-merger.mjs --hoechstens 3 --trocken' && ohneToken.aus.includes('NACHT_MERGER_TOKEN fehlt'), ohneToken.gestartet)
const leerUndTrocken = fahre({ MERGER_TOKEN_DA: '', TROCKEN: 'false', HOECHSTENS: '1' })
pruefe('leere Token-Angabe gilt als fehlend', leerUndTrocken.gestartet === 'tools/nacht-merger.mjs --hoechstens 1 --trocken', leerUndTrocken.gestartet)
rmSync(ordner, { recursive: true, force: true })

if (fehler > 0) {
  console.error(`nacht-merger-workflow.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`nacht-merger-workflow.test: ${anzahl} Fälle grün (Auslöser, Rechte, Token-Weiche, run-Block mit Ersatz-node in bash)`)
