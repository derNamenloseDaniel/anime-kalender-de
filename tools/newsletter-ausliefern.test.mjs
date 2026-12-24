/**
 * Prüft das selbsttätige Ausliefern des Newsletter-Workers (F193): Urteile aus `tools/newsletter-ausliefern.mjs` und die Tore im Workflow
 * `newsletter-ausliefern.yml` samt Reihenfolge. Kein Netz: Liste und `/health` kommen aus Fixtures.
 * Aufruf: node tools/newsletter-ausliefern.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { probiere, urteilHealth, veraltetText, warteAufMigrationen } from './newsletter-ausliefern.mjs'

const wurzel = fileURLToPath(new URL('..', import.meta.url))
const FREI = '✅ No migrations to apply!'
const OFFEN = '│ Name │\n│ 069-neu.sql │'

/** Spielt die Antworten der Reihe nach ab (die letzte bleibt stehen) und zählt Abrufe und Pausen. */
function ablauf(antworten) {
  const s = { abrufe: 0, pausen: [], zeilen: [] }
  s.lies = async () => {
    const a = antworten[Math.min(s.abrufe++, antworten.length - 1)]
    if (a instanceof Error) throw a
    return a
  }
  s.opt = (versuche) => ({ versuche, pauseMs: 7, warte: async (ms) => void s.pausen.push(ms), melde: (z) => s.zeilen.push(z) })
  return s
}

test('Migrationen: keine offen → sofort frei, ohne Pause', async () => {
  const s = ablauf([FREI])
  assert.equal(await warteAufMigrationen(s.lies, s.opt(3)), '')
  assert.deepEqual([s.abrufe, s.pausen], [1, []])
})

test('Migrationen: offen, dann eingespielt → wartet und gibt frei', async () => {
  const s = ablauf([OFFEN, OFFEN, FREI])
  assert.equal(await warteAufMigrationen(s.lies, s.opt(5)), '')
  assert.deepEqual([s.abrufe, s.pausen], [3, [7, 7]])
  assert.match(s.zeilen[0], /Versuch 1 von 5: offene Migration: 069-neu\.sql/)
})

test('Migrationen: bleibt offen → Grund mit Namen, nach dem letzten Versuch keine Pause', async () => {
  const s = ablauf([OFFEN])
  assert.equal(await warteAufMigrationen(s.lies, s.opt(3)), 'offene Migration: 069-neu.sql')
  assert.deepEqual([s.abrufe, s.pausen.length], [3, 2])
})

test('Migrationen: unlesbare Liste und Abruffehler gelten nie als leer', async () => {
  assert.match(await warteAufMigrationen(ablauf(['Authentication error 7403']).lies, ablauf([]).opt(1)), /nicht lesbar/)
  assert.match(await warteAufMigrationen(ablauf([new Error('Netz weg')]).lies, ablauf([]).opt(1)), /nicht lesbar: Netz weg/)
  assert.equal(await warteAufMigrationen(ablauf([new Error('Netz weg'), FREI]).lies, ablauf([]).opt(2)), '', 'ein Abruffehler darf sich erholen')
})

test('Probe: nur 200 mit ok: true besteht', () => {
  assert.equal(urteilHealth(200, '{"ok":true}'), '')
  assert.match(urteilHealth(500, '{"ok":true}'), /Status 500 statt 200/)
  assert.match(urteilHealth(200, '{"ok":false}'), /„ok“ fehlt/)
  assert.match(urteilHealth(200, '{"ok":"true"}'), /„ok“ fehlt/)
  assert.match(urteilHealth(200, 'null'), /„ok“ fehlt/)
  assert.match(urteilHealth(200, '<html>'), /kein JSON/)
})

test('Probe: Wiederholung bis zur gesunden Antwort, sonst der letzte Befund', async () => {
  const gesund = { status: 200, text: '{"ok":true}' }
  const krank = { status: 503, text: '' }
  const s = ablauf([new Error('Zeitüberschreitung'), krank, gesund])
  assert.equal(await probiere(s.lies, s.opt(3)), '')
  assert.deepEqual([s.abrufe, s.pausen], [3, [7, 7]])
  assert.match(s.zeilen[0], /Versuch 1 von 3: \/health: Zeitüberschreitung/)
  const k = ablauf([krank])
  assert.match(await probiere(k.lies, k.opt(2)), /Status 503/)
  assert.deepEqual([k.abrufe, k.pausen.length], [2, 1])
})

test('Veraltet: Text nennt die Zahl der neueren Dateien; Prozess endet mit 0, ein unbekannter Befehl mit 2', () => {
  assert.match(veraltetText('worker/src/index.ts\nshared/time.ts\n'), /Nicht ausgeliefert.*2 Dateien/)
  assert.match(veraltetText('\n'), /jüngste Worker-Code/)
  const dir = mkdtempSync(join(tmpdir(), 'newsletter-ausliefern-'))
  try {
    writeFileSync(join(dir, 'neuer.txt'), 'shared/time.ts\n')
    const cli = (...args) => spawnMitLimit(process.execPath, [join(wurzel, 'tools/newsletter-ausliefern.mjs'), ...args], { encoding: 'utf8', timeout: 20_000 })
    const r = cli('veraltet', join(dir, 'neuer.txt'))
    assert.deepEqual([r.status, /1 Dateien/.test(r.stdout)], [0, true])
    assert.equal(cli('gibtsnicht').status, 2)
    assert.equal(cli().status, 2)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const wf = parse(readFileSync(join(wurzel, '.github/workflows/newsletter-ausliefern.yml'), 'utf8'))
const job = wf.jobs.ausliefern
const schritt = (name) => job.steps.find((s) => s.name?.startsWith(name))

test('Workflow: nur push auf main mit Worker-Pfaden, kein PR, kein Handstart, ein Lauf zur Zeit', () => {
  assert.deepEqual(Object.keys(wf.on), ['push'])
  assert.deepEqual(wf.on.push, { branches: ['main'], paths: ['worker/src/**', 'worker/wrangler.toml', 'worker/tsconfig.json', 'shared/**'] })
  assert.deepEqual(wf.permissions, { contents: 'read' })
  assert.deepEqual(wf.concurrency, { group: 'newsletter-ausliefern', 'cancel-in-progress': false })
})

test('Workflow: Veraltet → Prüfungen → Migrationen → Ausliefern → Probe → Zurück → Befund', () => {
  const reihe = ['Veraltet', 'Abhängigkeiten', 'Prüfungen', 'Keine offene Migration', 'Ausliefern', 'Probe', 'Zurück', 'Befund'].map((n) => job.steps.indexOf(schritt(n)))
  assert.ok(reihe.every((i) => i >= 0), `Schritt fehlt: ${reihe}`)
  assert.deepEqual([...reihe].sort((a, b) => a - b), reihe)
  for (const n of ['Abhängigkeiten', 'Prüfungen', 'Keine offene Migration', 'Ausliefern', 'Probe']) assert.equal(schritt(n).if, "steps.veraltet.outputs.veraltet == 'nein'", n)
  assert.ok(job.steps.every((s) => !s['continue-on-error']), 'kein Tor darf still durchfallen')
  // Der Vergleich in „Veraltet?“ deckt dieselben Pfade wie der Auslöser.
  for (const p of wf.on.push.paths) assert.ok(schritt('Veraltet').run.includes(p.replace('/**', '')), p)
  assert.match(schritt('Prüfungen').run, /check:worker/)
  assert.match(schritt('Keine offene Migration').run, /newsletter-ausliefern\.mjs migrationen/)
  assert.match(schritt('Ausliefern').run, /wrangler deploy --config wrangler\.toml/)
  assert.equal(schritt('Ausliefern')['working-directory'], 'worker')
})

test('Workflow: gescheiterte Probe nimmt die Fassung zurück; Rot meldet sich; die Wartezeit passt in die Fristen', () => {
  assert.equal(schritt('Zurück').if, "failure() && steps.probe.outcome == 'failure'")
  assert.match(schritt('Zurück').run, /wrangler rollback --config wrangler\.toml --yes/)
  assert.equal(schritt('Befund').if, 'failure()')
  assert.ok(schritt('Befund').env.LAUF_TOKEN)
  // Ein Job-Abbruch durch die Frist gilt nicht als `failure()`: die Schritte müssen vorher selbst enden.
  const fristen = job.steps.map((s) => s['timeout-minutes'] ?? 0)
  assert.ok(schritt('Keine offene Migration')['timeout-minutes'] >= 13)
  assert.ok(fristen.reduce((a, b) => a + b, 0) < job['timeout-minutes'], `${fristen} gegen ${job['timeout-minutes']}`)
  for (const n of ['Abhängigkeiten', 'Prüfungen', 'Keine offene Migration', 'Ausliefern', 'Probe', 'Zurück']) assert.ok(schritt(n)['timeout-minutes'] > 0, n)
})

test('Statusanzeige kennt den Lauf', () => {
  assert.ok(readFileSync(join(wurzel, 'worker/src/lauf-sql.ts'), 'utf8').includes(`  '${wf.name}',\n`))
})
