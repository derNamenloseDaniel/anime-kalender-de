// Verdrahtung der Schreiblast: laeufe-aufraeumen druckt die Wachzeilen, tageskennzahlen --schreiblast und --anhaengen-Pfad füllen das Feld,
// auftrag-zweige-raeumen (Aufruf der Workflows) räumt auch weitere Zweige. Läuft mit einem falschen `gh` im PATH, ohne Netz (nur Linux/macOS).
import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { erzeugeZeilen } from './tageskennzahlen.mjs'
import { LEERE_BEKANNTE_WARNUNGEN } from './test-umgebung.mjs'

const tools = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url))
const GH = `#!/usr/bin/env node
const a = process.argv.slice(2).join(' ')
const aus = (t) => process.stdout.write(t)
if (a.includes('matching-refs')) aus('')
else if (a.includes('/branches')) aus('prtext/alt\\tfalse\\tsha1\\n')
else if (a.includes('git/commits/')) aus('2020-01-01T00:00:00Z')
else if (a.includes('/pulls')) aus('')
else if (a.includes('total_count')) aus('7')
else if (a.includes('api -i') || a.includes('api\\n-i')) aus('HTTP/2.0 200 OK\\nLink: <https://x?per_page=1&page=70>; rel="last"\\n\\n[]')
else if (a.includes('--jq')) aus('')
else aus('[]')
`

function mitFalschemGh(f) {
  const ordner = mkdtempSync(join(tmpdir(), 'schreiblast-gh-'))
  try {
    writeFileSync(join(ordner, 'gh'), GH)
    chmodSync(join(ordner, 'gh'), 0o755)
    return f(ordner, { ...process.env, PATH: `${ordner}:${process.env.PATH}`, LAUF_TOKEN: '' })
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
const lauf = (skript, args, env) => spawnMitLimit(process.execPath, [tools(skript), ...args], { encoding: 'utf8', env })
const unter = process.platform === 'win32' ? { skip: 'falsches gh nur unter Linux/macOS' } : {}

test('Wachphase druckt die Schreiblast-Zeilen (Aufruf in laeufe-aufraeumen)', unter, () => {
  mitFalschemGh((ordner, env) => {
    const r = lauf('laeufe-aufraeumen.mjs', ['--trocken', '--gesundheit', join(ordner, 'g.json'), '--schreiblast-speicher', join(ordner, 's.json')], { ...env, BEKANNTE_WARNUNGEN_DATEI: LEERE_BEKANNTE_WARNUNGEN })
    assert.match(r.stdout, /^ALARM Schreiblast: Commits 70\/30$/m, r.stdout + r.stderr)
    assert.doesNotMatch(r.stdout, /Schreiblast: PRs/, '70 von 80 PRs sind unter dem Budget')
    assert.doesNotMatch(r.stdout, /Schreiblast: Läufe/, "70 von 500 Läufen sind unter dem Budget")
  })
})

test('tageskennzahlen --schreiblast liest die Läufe je Konto und die Gesamtzahl', unter, () => {
  mitFalschemGh((_ordner, env) => {
    const r = lauf('tageskennzahlen.mjs', ['--schreiblast'], env)
    assert.equal(r.status, 0, r.stderr)
    const zeile = JSON.parse(r.stdout.split('\n')[0])
    assert.equal(zeile.jeIdentitaet.person.laeufe, 7)
    assert.equal(zeile.jeIdentitaet['claude[bot]'].dispatches, 7)
    assert.equal(zeile.summe.laeufe, 7)
  })
})

test('auftrag-zweige-raeumen (Aufruf der Workflows) nimmt weitere Zweige mit und zählt je Muster', unter, () => {
  mitFalschemGh((_ordner, env) => {
    const r = lauf('auftrag-zweige-raeumen.mjs', ['--trocken'], { ...env, GITHUB_REPOSITORY: 'o/r' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /würde löschen: prtext\/alt \(prtext-ohne-pr\)/)
    assert.match(r.stdout, /Je Muster: \{"prtext\/\*":1\}/)
  })
})

test('Anhängen-Pfad: schreiblast nur für Vortag und heute erhoben, ältere Tage ohne Feld', () => {
  const jetzt = Date.parse('2026-11-30T17:00:00Z')
  const q = {
    lehrenText: () => '',
    prs: () => [],
    commits: () => [],
    laeufe: () => [],
    urteile: () => [],
    seite: () => ({}),
    warne: () => {},
    kette: () => [],
    schreiblast: (tag) => ({ jeIdentitaet: { tag }, laeufeGesamt: 1 }),
  }
  const { zeilen } = erzeugeZeilen('2026-11-28', '2026-11-29', jetzt, q)
  const [alt, gestern] = zeilen.map((z) => JSON.parse(z))
  assert.equal('schreiblast' in alt, false)
  assert.deepEqual(gestern.schreiblast, { jeIdentitaet: { tag: '2026-11-29' }, laeufeGesamt: 1 })
})
