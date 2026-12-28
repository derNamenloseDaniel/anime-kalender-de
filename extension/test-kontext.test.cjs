/**
 * Das Testgerüst setzt die Zeitzone: Jeder Test der Erweiterung rechnet in deutscher Ortszeit, egal wo er läuft (27.12.2026).
 * Geprüft im eigenen Prozess, der wie Deploy und Bestandsbau in UTC startet.
 */
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const { join } = require('node:path')

const stunde = (...geruest) =>
  spawnSync(process.execPath, [...geruest, '-p', "[new Date('2026-12-27T12:00:00Z').getHours(), new Date('2026-07-01T12:00:00Z').getHours()].join()"], {
    encoding: 'utf8',
    env: { ...process.env, TZ: 'UTC' },
  }).stdout.trim()

assert.equal(stunde(), '12,12', 'Gegenprobe: ohne Gerüst gilt UTC')
assert.equal(stunde('--require', join(__dirname, 'test-kontext.cjs')), '13,14', 'mit Gerüst Berlin, Winter und Sommer')
console.log('  ✓ Zeitzone Berlin auch bei Start in UTC')
