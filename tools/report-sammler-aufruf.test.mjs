#!/usr/bin/env node
/**
 * **Die Berichte zu YouTube und RTL+ empfehlen einen Sammler-Aufruf, der läuft** (N42): Seit PR 8090 brechen die Sammler ohne `--abrufen` ab,
 * die Berichte nannten weiter den nackten Dateiaufruf. Gefahren wird jeder Bericht in einer Wegwerf-Wurzel ohne Befunddatei.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const wurzel = path.resolve(import.meta.dirname, '..')
const { scripts } = JSON.parse(readFileSync(path.join(wurzel, 'package.json'), 'utf8'))
const kulisse = mkdtempSync(path.join(tmpdir(), 'report-aufruf-'))
try {
  mkdirSync(path.join(kulisse, 'pipeline', 'lib'), { recursive: true })
  mkdirSync(path.join(kulisse, 'shared'))
  for (const datei of ['pipeline/report-youtube.mjs', 'pipeline/report-rtlplus.mjs', 'pipeline/lib/titel-muster.mjs', 'shared/time.ts']) cpSync(path.join(wurzel, datei), path.join(kulisse, datei))
  for (const [bericht, befehl, sammler] of [
    ['report-youtube.mjs', 'data:youtube:titel', 'pipeline/check-youtube.mjs'],
    ['report-rtlplus.mjs', 'data:rtlplus', 'pipeline/check-rtlplus.mjs'],
  ]) {
    const lauf = spawnSync(process.execPath, [path.join(kulisse, 'pipeline', bericht)], { encoding: 'utf8', timeout: 30000 })
    assert.equal(lauf.status, 1, `${bericht}: ohne Befunde Exit 1 (${lauf.stderr})`)
    assert.equal(lauf.stderr.trim(), `Erst \`npm run ${befehl}\` laufen lassen.`, bericht)
    assert.equal(scripts[befehl], `node ${sammler} --abrufen`, `${befehl} holt mit Schalter`)
  }
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log('report-sammler-aufruf: beide Berichte nennen den Sammler-Aufruf mit Schalter')
