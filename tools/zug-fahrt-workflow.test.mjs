/**
 * Test zu .github/workflows/zug-fahrt.yml: Form, Bedingung des Jobs als Wertetabelle, die Shell-Verzweigung des Schritts „Fahrt“ ausgeführt (mit `echo`
 * statt `node`) und jeder entstehende Aufruf gegen `main` aus tools/zug-fahrt.mjs gehalten. Erwartete Werte stehen fest hier.
 * Aufruf: node tools/zug-fahrt-workflow.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { parse } from 'yaml'
import { workflowOhneZweitversuch } from './checkout-zweitversuch.mjs'
import { main } from './zug-fahrt.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const text = readFileSync(resolve(WURZEL, '.github/workflows/zug-fahrt.yml'), 'utf8')
const doc = workflowOhneZweitversuch(parse(text))
const job = doc.jobs.fahrt
const schritte = job.steps
let faelle = 0
const fall = (name, fn) => {
  fn()
  faelle++
  console.log(`  ✓ ${name}`)
}

fall('nur diese Auslöser: workflow_run der Prüfkette auf zug-fahrt/zug-probe und workflow_dispatch', () => {
  const an = doc.on
  assert.deepEqual(Object.keys(an).sort(), ['workflow_dispatch', 'workflow_run'])
  assert.deepEqual(an.workflow_run, { workflows: ['PR-Prüfkette'], types: ['completed'], branches: ['zug-fahrt', 'zug-probe'] })
  assert.deepEqual(an.workflow_dispatch.inputs.modus.options, ['start', 'bau-deploy', 'urteil'])
  assert.deepEqual(an.workflow_dispatch.inputs.trocken, { description: an.workflow_dispatch.inputs.trocken.description, type: 'choice', options: ['auto', 'ja', 'nein'], default: 'auto' }, 'Wecker-Start ohne Eingaben = auto')
  assert.equal(an.workflow_dispatch.inputs.schieben.default, false, 'Schieben ist standardmäßig aus')
  assert.equal(an.workflow_dispatch.inputs.schieben.type, 'boolean')
  const { description, ...ausloeser } = an.workflow_dispatch.inputs.ausloeser
  assert.deepEqual(ausloeser, { type: 'choice', options: ['hand', 'takt'], default: 'hand' }, `ohne Angabe gilt der Start als von Hand (${description})`)
  assert.deepEqual(Object.keys(an.workflow_dispatch.inputs).sort(), ['ausloeser', 'lauf', 'modus', 'schieben', 'trocken'])
})
fall('ein Job, kein Lauf bricht einen anderen ab, Frist unter 10 Minuten, Rechte knapp', () => {
  assert.deepEqual(Object.keys(doc.jobs), ['fahrt'])
  assert.deepEqual(doc.concurrency, { group: 'zug-fahrt', 'cancel-in-progress': false })
  assert.ok(job['timeout-minutes'] <= 10)
  assert.deepEqual(doc.permissions, { contents: 'read' })
  // checks/statuses: die Herkunftsprüfung liest die Kette jedes Unter-PR (statusCheckRollup, tools/zug-herkunft.mjs)
  assert.deepEqual(job.permissions, { contents: 'read', 'pull-requests': 'write', actions: 'write', checks: 'read', statuses: 'read' })
})
fall('Schritte in fester Reihenfolge; das App-Token sieht nur der Checkout (fetch-depth gibt es dort nicht: Verlauf holt der nächste Schritt)', () => {
  assert.deepEqual(schritte.map((s) => s.name ?? s.uses), ['App-Token holen', 'actions/checkout@v4', 'Verlauf holen und Kennung setzen', 'Fahrt'])
  assert.deepEqual(schritte[1].with, { token: '${{ steps.app.outputs.token }}' })
  assert.equal(text.split('steps.app.outputs.token').length - 1, 2, 'das App-Token nennen nur der Checkout und sein zweiter Versuch')
  assert.match(schritte[2].run, /if timeout -k 5 240 git fetch --quiet --unshallow origin; then/)
})
fall('Der Verlauf-Fetch wird dreimal versucht (Pausen 10 s und 30 s); nach dem dritten Fehlschlag ::error:: und Exit 1', () => {
  const lauf = schritte[2].run
  assert.match(lauf, /for versuch in 1 2 3/)
  assert.match(lauf, /sleep 10/)
  assert.match(lauf, /sleep 30/)
  assert.match(lauf, /::error::git fetch --unshallow scheiterte dreimal/)
  assert.match(lauf, /exit 1/)
})
fall('Verlauf: ein hängender Abruf bricht nach der Frist ab, die Sperrdatei geht weg, der zweite Versuch gelingt', () => {
  const ordner = mkdtempSync(join(tmpdir(), 'zug-verlauf-'))
  try {
    mkdirSync(join(ordner, '.git'))
    // Ersatz-git: der erste Abruf legt shallow.lock an und hängt, der nächste gelingt nur ohne sie.
    const git = ['#!/bin/bash', 'echo "$1" >> aufrufe.log', 'case "$1" in', '  rev-parse) echo true ;;', '  fetch) if [ ! -e hing ]; then touch hing .git/shallow.lock; exec sleep 60; fi; [ ! -e .git/shallow.lock ] ;;', 'esac', '']
    writeFileSync(join(ordner, 'git'), git.join('\n'))
    chmodSync(join(ordner, 'git'), 0o755)
    const lauf = schritte[2].run.replace('timeout -k 5 240 ', 'timeout -k 5 1 ').replace('sleep 10;', 'sleep 0;')
    const r = spawnSync('bash', ['-e', '-c', lauf], { cwd: ordner, env: { ...process.env, PATH: ordner + delimiter + process.env.PATH }, encoding: 'utf8', timeout: 20000 })
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.deepEqual(readFileSync(join(ordner, 'aufrufe.log'), 'utf8').trim().split('\n'), ['rev-parse', 'fetch', 'fetch', 'config', 'config'])
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
})
fall('Schritt Fahrt: env genau diese acht, GH_TOKEN ist das Workflow-Token, kein Ausdruck im Skripttext', () => {
  assert.deepEqual(schritte[3].env, {
    GH_TOKEN: '${{ github.token }}',
    EREIGNIS: '${{ github.event_name }}',
    MODUS: '${{ inputs.modus }}',
    TROCKEN: '${{ inputs.trocken }}',
    AUSLOESER: '${{ inputs.ausloeser }}',
    KETTENLAUF: '${{ inputs.lauf }}',
    SCHIEBEN: '${{ inputs.schieben }}',
    ZWEIG: '${{ github.event.workflow_run.head_branch }}',
    LAUF: '${{ github.event.workflow_run.id }}',
  })
  for (const s of schritte) if (s.run) assert.ok(!s.run.includes('${{'), `Ausdruck im run von ${s.name}`)
})
fall('das Werkzeug, das der Schritt aufruft, gibt es', () => assert.ok(existsSync(resolve(WURZEL, 'tools/zug-fahrt.mjs'))))

console.log('Bedingung des Jobs (Ausdruck als JavaScript ausgewertet, Wertetabelle)')
const bedingung = String(job.if).replace(/\s+/g, ' ')
const wert = (github) => new Function('github', `return (${bedingung})`)(github)
const lauf = (extra = {}) => ({ event_name: 'workflow_run', repository: 'o/r', event: { workflow_run: { event: 'pull_request', head_repository: { full_name: 'o/r' }, head_branch: 'zug-fahrt', ...extra } } })
const TABELLE = [
  ['workflow_dispatch', { event_name: 'workflow_dispatch', repository: 'o/r', event: { workflow_run: {} } }, true],
  ['Kette auf zug-fahrt', lauf(), true],
  ['Kette auf zug-probe', lauf({ head_branch: 'zug-probe' }), true],
  ['Kette auf main', lauf({ head_branch: 'main' }), false],
  ['Kette auf zug (Unter-PR)', lauf({ head_branch: 'zug' }), false],
  ['Zweig mit Anhang zug-fahrt2', lauf({ head_branch: 'zug-fahrt2' }), false],
  ['Fork-PR mit Zweig zug-fahrt', lauf({ head_repository: { full_name: 'x/r' } }), false],
  ['Kette lief für einen push, nicht für einen PR', lauf({ event: 'push' }), false],
]
for (const [name, github, soll] of TABELLE) fall(`${name} → ${soll}`, () => assert.equal(wert(github), soll))

console.log('Schritt Fahrt: Shell-Verzweigung mit echo statt node')
const run = schritte[3].run
const aufrufe = (env) => {
  const r = spawnSync('bash', ['-c', run.replaceAll('node tools/zug-fahrt.mjs', 'echo ZUG')], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 30000 })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim().split('\n')
}
assert.equal(run.split('node tools/zug-fahrt.mjs').length - 1, 6, 'sechs Aufrufe: urteil (Kette), urteil (Hand), echt, start --auto --takt, start --auto, trocken')
assert.equal(run.split('--schieben').length - 1, 1, '--schieben steht genau einmal, im Hand-Urteil')
// Start von Hand ohne Eingaben: GitHub füllt die Vorgaben ein (modus start, trocken auto, schieben false, ausloeser hand). Der Wecker setzt nur ausloeser: takt.
const VOR = { EREIGNIS: 'workflow_dispatch', MODUS: 'start', TROCKEN: 'auto', AUSLOESER: 'hand', SCHIEBEN: 'false', KETTENLAUF: '', ZWEIG: '', LAUF: '' }
const SCHRITT = [
  ['workflow_run → urteil mit Zweig, Lauf und --auto (der Schalter auf main entscheidet das Schieben)', { ...VOR, EREIGNIS: 'workflow_run', MODUS: '', TROCKEN: '', ZWEIG: 'zug-probe', LAUF: '123' }, ['ZUG urteil --zweig zug-probe --lauf 123 --auto']],
  ['workflow_run schiebt nie von Hand, auch wenn SCHIEBEN gesetzt wäre', { ...VOR, EREIGNIS: 'workflow_run', MODUS: '', TROCKEN: 'nein', SCHIEBEN: 'true', ZWEIG: 'zug-fahrt', LAUF: '55' }, ['ZUG urteil --zweig zug-fahrt --lauf 55 --auto']],
  ['Hand, urteil, Standard auto → trocken, nicht schieben', { ...VOR, MODUS: 'urteil', KETTENLAUF: '77' }, ['ZUG urteil --zweig zug-fahrt --lauf 77 --trocken']],
  ['Hand, urteil, trocken ja', { ...VOR, MODUS: 'urteil', KETTENLAUF: '77', TROCKEN: 'ja' }, ['ZUG urteil --zweig zug-fahrt --lauf 77 --trocken']],
  ['Hand, urteil, trocken und schieben → bleibt trocken, --schieben wird weitergereicht (der Dry-Run entscheidet im Werkzeug)', { ...VOR, MODUS: 'urteil', KETTENLAUF: '77', SCHIEBEN: 'true' }, ['ZUG urteil --zweig zug-fahrt --lauf 77 --trocken --schieben']],
  ['Hand, urteil, nicht trocken, nicht schieben', { ...VOR, MODUS: 'urteil', KETTENLAUF: '77', TROCKEN: 'nein' }, ['ZUG urteil --zweig zug-fahrt --lauf 77']],
  ['Hand, urteil, nicht trocken, schieben', { ...VOR, MODUS: 'urteil', KETTENLAUF: '77', TROCKEN: 'nein', SCHIEBEN: 'true' }, ['ZUG urteil --zweig zug-fahrt --lauf 77 --schieben']],
  ['Hand, start mit gesetztem SCHIEBEN: kein --schieben', { ...VOR, TROCKEN: 'nein', SCHIEBEN: 'true' }, ['ZUG start']],
  ['Hand ohne Eingaben: start --auto, ohne --takt', VOR, ['ZUG start --auto']],
  ['Wecker (ausloeser takt): start --auto --takt', { ...VOR, AUSLOESER: 'takt' }, ['ZUG start --auto --takt']],
  ['takt macht nur den Start zum geplanten', { ...VOR, AUSLOESER: 'takt', MODUS: 'bau-deploy' }, ['ZUG bau-deploy --trocken']],
  ['Hand, start, trocken ja', { ...VOR, TROCKEN: 'ja' }, ['ZUG start --trocken']],
  ['Hand, start, echt', { ...VOR, TROCKEN: 'nein' }, ['ZUG start']],
  ['Hand, bau-deploy, auto → trocken (auto macht nur den Start scharf)', { ...VOR, MODUS: 'bau-deploy' }, ['ZUG bau-deploy --trocken']],
  ['Hand, bau-deploy, trocken ja', { ...VOR, MODUS: 'bau-deploy', TROCKEN: 'ja' }, ['ZUG bau-deploy --trocken']],
  ['Hand, bau-deploy, echt', { ...VOR, MODUS: 'bau-deploy', TROCKEN: 'nein' }, ['ZUG bau-deploy']],
  ['alter Wert true (vor der Umstellung) → trocken', { ...VOR, TROCKEN: 'true' }, ['ZUG start --trocken']],
  ['alter Wert false → trocken, nie still scharf', { ...VOR, TROCKEN: 'false' }, ['ZUG start --trocken']],
]
for (const [name, env, soll] of SCHRITT) fall(name, () => assert.deepEqual(aufrufe(env), soll))

console.log('jeder Aufruf des Schritts ist für main() ein gültiger Aufruf (Exit 0, kein Aufruf-Fehler)')
let laufZweig = ''
const kulisse = {
  gh: (a) => {
    if (a[0] === 'run' && a[1] === 'view') return JSON.stringify({ databaseId: 123, workflowName: 'PR-Prüfkette', headBranch: laufZweig, headSha: 'a'.repeat(40), status: 'in_progress', conclusion: '' })
    if (a[0] === 'pr' && a[1] === 'list') return '[]'
    throw new Error(`Attrappe kennt nicht: ${a.join(' ')}`)
  },
  git: () => '', // ls-remote ohne Treffer: Zweig zug fehlt
}
for (const [name, args] of [['urteil --auto (Kettenlauf)', ['urteil', '--zweig', 'zug-probe', '--lauf', '123', '--auto']], ['start --trocken', ['start', '--trocken']], ['start --auto', ['start', '--auto']], ['start', ['start']], ['bau-deploy --trocken', ['bau-deploy', '--trocken']], ['urteil von Hand --trocken --schieben', ['urteil', '--zweig', 'zug-fahrt', '--lauf', '123', '--trocken', '--schieben']]]) {
  fall(`main(${name}) → 0`, () => {
    const zeilen = []
    laufZweig = args[args.indexOf('--zweig') + 1] ?? ''
    assert.equal(main(args, { ...kulisse, melde: (z) => zeilen.push(z) }), 0, zeilen.join('\n'))
    assert.ok(!zeilen.some((z) => /Aufruf:|FEHLER/.test(z)), zeilen.join('\n'))
  })
}

console.log(`zug-fahrt-workflow.test: ${faelle} Fälle grün`)
