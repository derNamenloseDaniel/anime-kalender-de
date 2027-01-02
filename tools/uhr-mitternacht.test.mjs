/**
 * Prüft `tools/uhr-mitternacht.mjs` und fährt damit die Nachtprobe: jeder Werkzeugtest mit Uhr-Vorgabe muss auch um 00:05 Berlin grün sein.
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { auswahl, fahre, naechsteNacht } from './uhr-mitternacht.mjs'

const nacht = (iso) => naechsteNacht(new Date(iso)).toISOString()
assert.equal(nacht('2027-01-01T12:00:00Z'), '2027-01-01T23:05:00.000Z', 'Winter')
assert.equal(nacht('2027-07-01T12:00:00Z'), '2027-07-01T22:05:00.000Z', 'Sommer')
assert.equal(nacht('2027-01-01T23:04:00Z'), '2027-01-01T23:05:00.000Z', 'kurz davor: dieselbe Nacht')
assert.equal(nacht('2027-01-01T23:05:00Z'), '2027-01-02T23:05:00.000Z', 'genau dann: die nächste')
assert.equal(nacht('2027-03-27T23:30:00Z'), '2027-03-28T22:05:00.000Z', 'über die Umstellung im März')
assert.equal(nacht('2027-10-30T22:30:00Z'), '2027-10-31T23:05:00.000Z', 'über die Umstellung im Oktober')

// Kulisse in der Form des Anlasses: Vorgabe im Optionen-Objekt, Aufruf ohne `jetzt`, rot nur gleich nach Mitternacht.
const kulisse = mkdtempSync(join(tmpdir(), 'uhr-mitternacht-'))
try {
  const stunde = "new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit' }).format(jetzt)"
  writeFileSync(join(kulisse, 'fahrt.mjs'), `export function start(ctx) {\n  const { jetzt = new Date() } = ctx\n  return ${stunde}.startsWith('00') ? 1 : 0\n}\n`)
  writeFileSync(join(kulisse, 'ohne.mjs'), 'export const start = () => 0\n')
  const test = (modul, ctx) => `import { start } from './${modul}'\nprocess.exit(start(${ctx}))\n`
  writeFileSync(join(kulisse, 'alt.test.mjs'), test('fahrt.mjs', '{}'))
  writeFileSync(join(kulisse, 'fest.test.mjs'), test('fahrt.mjs', "{ jetzt: new Date('2026-12-01T10:00:00Z') }"))
  writeFileSync(join(kulisse, 'fremd.test.mjs'), test('ohne.mjs', '{}'))
  const dateien = auswahl(kulisse)
  assert.deepEqual(dateien, ['alt.test.mjs', 'fest.test.mjs'], 'nur Tests, die ein Modul mit Uhr-Vorgabe importieren')
  assert.deepEqual(await fahre(dateien, { ordner: kulisse, jetzt: new Date('2027-01-01T12:00:00Z') }), ['alt.test.mjs'])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

const echte = auswahl()
for (const anlass of ['zug-fahrt.test.mjs', 'zug-fahrt-schnell.test.mjs']) assert.ok(echte.includes(anlass), `${anlass} fehlt in der Auswahl`)
assert.deepEqual(await fahre(echte), [], 'um 00:05 Berlin rote Tests (Ausgabe oben): feste Zeit an den Aufruf geben')
console.log(`uhr-mitternacht.test: ok, ${echte.length} Tests auch um 00:05 Berlin grün`)
