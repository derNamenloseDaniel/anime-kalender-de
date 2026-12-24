/**
 * Zusicherungen zu `tools/wache-lesestand.mjs` (24.12.2026): Bleibt der Lesestand der Sammelartikel liegen, sagt es die Wachphase.
 * Verdrahtung über den echten Aufrufer `tools/laeufe-aufraeumen.mjs`, ohne gh und ohne Netz.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lesestandBefund, lesestandZeilen } from './wache-lesestand.mjs'

const NAME = 'sammelartikel-stand.json'
/** Der echte Stand, der ab dem 16.12.2026 auf main liegen blieb. */
const LAG = { stand: '2026-12-15T23:30:43Z', letzterAusgang: 'ok', letzterLauf: '2026-12-16T04:15:22Z', pauseBis: '2026-11-12T05:12:30Z' }
const am = (iso) => Date.parse(iso)

// Gelesen: Es zählt der Lauf. 24 h später still, bei genau 50 h noch still, eine Sekunde darüber Alarm.
assert.deepEqual(lesestandBefund(LAG, am('2026-12-17T04:15:22Z')), [])
assert.deepEqual(lesestandBefund(LAG, am('2026-12-18T06:15:22Z')), [])
assert.equal(lesestandBefund(LAG, am('2026-12-18T06:15:23Z')).length, 1)
assert.deepEqual(lesestandBefund(LAG, am('2026-12-24T00:15:22Z')), [
  'ALARM Sammelartikel nur bis 2026-12-16T04:15:22Z gelesen, vor 7.8 Tagen (Grenze 50 h, letzter Ausgang ok): Kommt der Fund des Tageslaufs („Täglich — alle Quellen“) noch auf main?',
])

// Ausweichweg zählt als gelesen; Pause, robots und Fehler nicht: Dann gilt der jüngste gelesene Artikel, auch wenn der Lauf frisch ist.
const jetzt = am('2026-12-18T04:20:00Z')
const frisch = (letzterAusgang) => ({ stand: '2026-12-15T23:30:43Z', letzterAusgang, letzterLauf: '2026-12-18T04:15:00Z' })
for (const gut of ['ok', 'ausweichweg']) assert.deepEqual(lesestandBefund(frisch(gut), jetzt), [], gut)
for (const schlecht of ['pause', 'robots', 'fehler']) assert.match(lesestandBefund(frisch(schlecht), jetzt)[0], new RegExp(`^ALARM Sammelartikel nur bis 2026-12-15T23:30:43Z gelesen, vor 2\\.2 Tagen .*letzter Ausgang ${schlecht}`))
assert.match(lesestandBefund({ stand: '2026-12-15T23:30:43Z' }, jetzt)[0], /letzter Ausgang unbekannt/)

// Kein Zeitpunkt ist eine Meldung, nie Schweigen.
assert.deepEqual(lesestandBefund({ letzterAusgang: 'ok' }, jetzt), [`ALARM? data/${NAME}: kein lesbarer Zeitpunkt (undefined)`])

const wo = mkdtempSync(join(tmpdir(), 'lesestand-'))
try {
  const pfad = join(wo, 'data', NAME)
  mkdirSync(join(wo, 'data'), { recursive: true })
  assert.match(lesestandZeilen(wo, jetzt)[0], /^ALARM\? .* nicht lesbar: ENOENT/)
  writeFileSync(pfad, 'kaputt\nzweite Zeile')
  assert.match(lesestandZeilen(wo, jetzt)[0], /^ALARM\? [^\n]* nicht lesbar: [^\n]+$/)
  writeFileSync(pfad, JSON.stringify(LAG))

  // Verdrahtung: Die Wachphase druckt die Zeile (der Stand von 2026 ist für jede echte Uhr zu alt).
  const ohneNetz = 'import cp from "node:child_process";import{syncBuiltinESMExports}from "node:module";cp.execFileSync=()=>{throw new Error("gh weg")};syncBuiltinESMExports();globalThis.fetch=async()=>new Response("{}",{status:500})'
  const speicher = ['weich', 'schreiblast', 'haenger'].flatMap((n) => [`--${n}-speicher`, join(wo, `${n}.json`)])
  const wache = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(ohneNetz)}`, fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url)), '--trocken', '--wurzel', wo, ...speicher], { encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...process.env, LAUF_TOKEN: '', BEKANNTE_WARNUNGEN_DATEI: fileURLToPath(new URL('./testdaten/bekannte-warnungen-leer.json', import.meta.url)) } })
  assert.match(wache.stdout, /^ALARM Sammelartikel nur bis 2026-12-16T04:15:22Z gelesen, vor \d/m, `${wache.stdout}${wache.stderr}`)
} finally {
  rmSync(wo, { recursive: true, force: true })
}
console.log('wache-lesestand.test: alle Fälle grün')
