/**
 * Test zur Verdrahtung der Schlussjobs im Bestandsbau (30.11.2026): `nach-rot` stößt claude-reparatur an, `nach-gruen` den Deploy und die Sammler-Neuprüfung.
 * Das Zusammenspiel ist erst im echten Lauf messbar; hier steht, was im geparsten YAML stehen muss, damit es nicht still wegfällt (Mutanten:
 * tools/mutationen/bestand-schlussjobs.json). Aufruf: node tools/bestand-schlussjobs.test.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'

const lade = (datei) => parse(readFileSync(new URL(`../.github/workflows/${datei}`, import.meta.url), 'utf8'))
const auslöser = (wf) => Object.keys(wf.on ?? wf[true])
const bau = lade('bestand-bauen.yml')
const reparatur = lade('claude-reparatur.yml')
const sammler = lade('sammler-rot-erneut.yml')
const deploy = lade('deploy.yml')
const run = (job) => job.steps.map((s) => s.run ?? '').join('\n')

// nach-rot: bei Rot, ruft die Untersuchung mit allen drei Eingaben, darf Workflows starten.
const rot = bau.jobs['nach-rot']
assert.deepEqual(rot.needs, ['vorab', 'bauen'], 'nach-rot wartet auf Vorab und Bau')
assert.match(rot.if, /failure\(\)/, 'nach-rot läuft nur bei Rot')
assert.equal(rot.permissions.actions, 'write', 'nach-rot darf per Dispatch starten')
for (const t of ['gh workflow run claude-reparatur.yml', '-f lauf_id="$GITHUB_RUN_ID"', '-f lauf_name="$GITHUB_WORKFLOW"', '-f lauf_sha="$GITHUB_SHA"', '--ref main'])
  assert.ok(run(rot).includes(t), `nach-rot enthält ${t}`)
assert.equal(rot.steps[0].env.GH_TOKEN, '${{ github.token }}', 'nach-rot: Token')

// claude-reparatur: nimmt genau diese Eingaben an, bleibt auf die Wache gehängt, nicht mehr auf den Bestandsbau.
const eingaben = (reparatur.on ?? reparatur[true]).workflow_dispatch.inputs
assert.deepEqual(Object.keys(eingaben).sort(), ['lauf_id', 'lauf_name', 'lauf_sha'], 'claude-reparatur: Eingaben')
assert.deepEqual((reparatur.on ?? reparatur[true]).workflow_run.workflows, ['Wache — Delta und Briefkasten'], 'claude-reparatur: nur noch die Wache als workflow_run')
assert.match(reparatur.jobs.untersuchen.if, /workflow_dispatch/, 'claude-reparatur: der Dispatch kommt am Job-if durch')

// nach-gruen: nach grünem Bau, Deploy-Skript und Sammler-Abfrage sind ausgecheckt und werden aufgerufen.
const gruen = bau.jobs['nach-gruen']
assert.equal(gruen.needs, 'bauen', 'nach-gruen wartet auf den Bau')
assert.match(gruen.if, /needs\.bauen\.result == 'success'/, 'nach-gruen läuft nur nach grünem Bau')
assert.equal(gruen.permissions.actions, 'write', 'nach-gruen darf per Dispatch starten')
const checkouts = gruen.steps.filter((s) => String(s.uses).startsWith('actions/checkout'))
assert.equal(checkouts.length, 2, 'nach-gruen hat zwei Checkout-Versuche')
for (const checkout of checkouts) for (const datei of ['tools/deploy-anstossen.mjs', 'tools/markierte-sammler-prs.sh']) assert.ok(checkout.with['sparse-checkout'].includes(datei), `nach-gruen checkt ${datei} in jedem Versuch aus`)
assert.ok(run(gruen).includes('node tools/deploy-anstossen.mjs'), 'nach-gruen ruft das Deploy-Skript')
const deployStep = gruen.steps.find((s) => s.run === 'node tools/deploy-anstossen.mjs')
assert.equal(deployStep.env.LAUF_ID, '${{ github.run_id }}', 'Deploy-Schritt kennt die Laufnummer')
assert.equal(deployStep.env.GH_REPO, '${{ github.repository }}', 'Deploy-Schritt kennt das Repo')
for (const t of ['bash tools/markierte-sammler-prs.sh', 'gh workflow run sammler-rot-erneut.yml']) assert.ok(run(gruen).includes(t), `nach-gruen enthält ${t}`)
assert.match(gruen.steps.find((s) => String(s.run).includes('sammler-rot-erneut')).if, /refs\/heads\/main/, 'Sammler-Neuprüfung nur auf main')

// Ziele: deploy.yml und sammler-rot-erneut.yml lassen sich per Dispatch starten und hängen nicht mehr am Bestandsbau.
assert.ok(auslöser(deploy).includes('workflow_dispatch') && !auslöser(deploy).includes('workflow_run'), 'deploy.yml: Dispatch ja, workflow_run nein')
assert.deepEqual(auslöser(sammler), ['workflow_dispatch'], 'sammler-rot-erneut.yml: nur Dispatch')
assert.ok(sammler.jobs.suche.steps.some((s) => String(s.run).includes('markierte-sammler-prs.sh')), 'sammler-rot-erneut.yml nutzt dieselbe Abfrage')

console.log('✓ bestand-schlussjobs: nach-rot, nach-gruen, Eingaben von claude-reparatur, Auslöser von deploy und sammler-rot-erneut')
