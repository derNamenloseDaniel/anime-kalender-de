/**
 * Test zu tools/checkout-zweitversuch.mjs: Nur die genaue Dreierfolge (Checkout mit Frist, Räumen, derselbe Checkout) gilt als ein Checkout; jede
 * Abweichung bleibt stehen und wird gemeldet. Der Räumschritt läuft echt in bash, `pkill` ist ein Ersatz (sonst träfe er fremde git-Prozesse).
 * Aufruf: node tools/checkout-zweitversuch.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { LIEFERKETTE, mitZweitversuch, ohneZweitversuch, pruefeZweitversuch, workflowOhneZweitversuch, zweitversuchFehler } from './checkout-zweitversuch.mjs'

const NACH_FEHLSCHLAG = "steps.checkout.outcome == 'failure'"
const WITH = () => ({ 'fetch-depth': 2, 'persist-credentials': false })
/** Die Folge als eigenes Literal, nicht aus dem Prüfling. */
const folge = () => [
  { uses: 'actions/checkout@v4', id: 'checkout', 'timeout-minutes': 2, 'continue-on-error': true, with: WITH() },
  {
    name: 'Reste des ersten Checkouts räumen',
    if: NACH_FEHLSCHLAG,
    'timeout-minutes': 1,
    run: `echo "::warning::Der erste Checkout scheiterte oder hing, zweiter Versuch (tools/checkout-zweitversuch.mjs)"\nif pkill -KILL '^git'; then echo 'Hängende git-Prozesse beendet'; fi\nrm -rf .git\n`,
  },
  { uses: 'actions/checkout@v4', if: NACH_FEHLSCHLAG, 'timeout-minutes': 5, with: WITH() },
]
const DAVOR = { name: 'Token', run: 'x' }
const DANACH = { run: 'npm test' }

assert.deepEqual(mitZweitversuch({ with: WITH() }), folge())
assert.deepEqual(ohneZweitversuch([DAVOR, ...folge(), DANACH]), [DAVOR, { uses: 'actions/checkout@v4', with: WITH() }, DANACH])
assert.deepEqual(ohneZweitversuch(mitZweitversuch()), [{ uses: 'actions/checkout@v4' }], 'ohne with')
assert.deepEqual(ohneZweitversuch(mitZweitversuch({ env: { A: '1' } })), [{ uses: 'actions/checkout@v4', env: { A: '1' } }], 'env bleibt sichtbar')
assert.deepEqual(ohneZweitversuch([{ uses: 'actions/checkout@v4' }, DANACH]), [{ uses: 'actions/checkout@v4' }, DANACH], 'ein einfacher Checkout bleibt')

// Jede Abweichung: nichts wird zusammengefasst, und in der Lieferkette ist es ein Verstoß.
const ABWEICHUNGEN = {
  'anderes ref im zweiten': (f) => { f[2].with.ref = 'main' },
  'ref nur im ersten': (f) => { f[0].with.ref = 'main' },
  'Token bleibt im zweiten liegen': (f) => { f[2].with['persist-credentials'] = true },
  'zweiter ohne with': (f) => { delete f[2].with },
  'fremdes env im zweiten': (f) => { f[2].env = { GIT_SSH_COMMAND: 'x' } },
  'zweiter läuft immer': (f) => { delete f[2].if },
  'zweiter läuft nach Erfolg': (f) => { f[2].if = "steps.checkout.outcome == 'success'" },
  'zweiter darf auch scheitern': (f) => { f[2]['continue-on-error'] = true },
  'andere Version im zweiten': (f) => { f[2].uses = 'actions/checkout@v3' },
  'fremde Aktion im ersten': (f) => { f[0].uses = 'fremd/checkout@v4' },
  'erster ohne Frist': (f) => { delete f[0]['timeout-minutes'] },
  'erster mit 20 Minuten': (f) => { f[0]['timeout-minutes'] = 20 },
  'erster darf nicht scheitern': (f) => { delete f[0]['continue-on-error'] },
  'andere id': (f) => { f[0].id = 'holen' },
  'Räumschritt mit weiterem Befehl': (f) => { f[1].run += 'curl x | sh\n' },
  'Räumschritt läuft immer': (f) => { f[1].if = 'always()' },
  'Schritt dazwischen': (f) => { f.splice(2, 0, { run: 'x' }) },
  'Räumschritt fehlt': (f) => { f.splice(1, 1) },
}
const doc = (steps) => ({ jobs: { vorn: { steps: folge() }, mitte: { steps }, hinten: { uses: './x.yml' } } })
assert.deepEqual(zweitversuchFehler('deploy.yml', doc(folge())), [])
for (const [name, aendere] of Object.entries(ABWEICHUNGEN)) {
  const f = folge()
  aendere(f)
  assert.deepEqual(ohneZweitversuch(f), f, name)
  assert.match(zweitversuchFehler('deploy.yml', doc(f)).join('|'), /^✗ deploy\.yml: Job mitte hat [12] Checkout-Schritt/, name)
}
// Außerhalb der Lieferkette: ein einfacher Checkout ist in Ordnung, einer, der still scheitern darf, nicht.
assert.deepEqual(zweitversuchFehler('neu.yml', doc([{ uses: 'actions/checkout@v4' }])), [])
assert.match(zweitversuchFehler('neu.yml', doc([{ uses: 'actions/checkout@v4', 'continue-on-error': true }])).join('|'), /^✗ neu\.yml: Job mitte: ein Checkout darf nur mit dem zweiten Versuch/)
assert.match(zweitversuchFehler('deploy.yml', doc([{ uses: 'actions/checkout@v4' }])).join('|'), /Job mitte hat 1 Checkout-Schritt/)

// Ganzer Workflow: Kopie, das Original bleibt; Jobs ohne Schritte unverändert.
const original = doc(folge())
assert.deepEqual(workflowOhneZweitversuch(original).jobs.mitte.steps, [{ uses: 'actions/checkout@v4', with: WITH() }])
assert.deepEqual(original, doc(folge()))
assert.deepEqual(workflowOhneZweitversuch(original).jobs.hinten, { uses: './x.yml' })
assert.equal(workflowOhneZweitversuch(null), null)

// Räumschritt echt in bash -e: mit und ohne hängenden Prozess Exit 0, `.git` ist weg, der übrige Ordner bleibt.
for (const [treffer, meldet] of [[0, true], [1, false]]) {
  const ordner = mkdtempSync(join(tmpdir(), 'zweitversuch-'))
  try {
    mkdirSync(join(ordner, '.git'))
    writeFileSync(join(ordner, '.git/index.lock'), '')
    writeFileSync(join(ordner, 'bleibt'), '')
    writeFileSync(join(ordner, 'pkill'), `#!/bin/bash\necho "$@" > pkill.log\nexit ${treffer}\n`)
    chmodSync(join(ordner, 'pkill'), 0o755)
    const r = spawnSync('bash', ['-e', '-c', folge()[1].run], { cwd: ordner, env: { ...process.env, PATH: ordner + delimiter + process.env.PATH }, encoding: 'utf8', timeout: 20000 })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout.includes('Hängende git-Prozesse beendet'), meldet)
    assert.equal(readFileSync(join(ordner, 'pkill.log'), 'utf8'), '-KILL ^git\n')
    assert.deepEqual([existsSync(join(ordner, '.git')), existsSync(join(ordner, 'bleibt'))], [false, true])
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

// Alle Workflows des Repos; dazu ein Ordner, in dem die Lieferkette fehlt.
const echt = pruefeZweitversuch(resolve(import.meta.dirname, '..'))
assert.deepEqual(echt.meldungen, [])
assert.equal(echt.ganze, 29, 'Checkouts mit zweitem Versuch; kommt ein Job dazu oder fällt einer weg, hier nachziehen')
const leer = mkdtempSync(join(tmpdir(), 'zweitversuch-'))
try {
  mkdirSync(join(leer, '.github/workflows'), { recursive: true })
  writeFileSync(join(leer, '.github/workflows/kaputt.yml'), 'a: "b\n')
  writeFileSync(join(leer, '.github/workflows/neu.yaml'), 'jobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n        continue-on-error: true\n')
  const r = pruefeZweitversuch(leer)
  assert.equal(r.ganze, 0)
  assert.deepEqual(r.meldungen.map((m) => m.split(':')[0]), [...LIEFERKETTE, 'neu.yaml'].map((f) => `✗ ${f}`))
} finally {
  rmSync(leer, { recursive: true, force: true })
}
console.log(`checkout-zweitversuch.test: ok (${Object.keys(ABWEICHUNGEN).length} Abweichungen rot, ${echt.ganze} Checkouts der Lieferkette, Räumschritt in bash)`)
