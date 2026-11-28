/**
 * Test der Auftrags-Workflows. 1) Verdrahtung Workflow → Skriptschalter von `auftrag-zweige-raeumen.yml`: ohne Eingabe (leer, fehlend) und mit "true" läuft der
 * Trockenlauf, nur ausdrückliches "false" löscht. Der `run:`-Block wird mit einer Attrappe für `node` in bash gefahren.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const yml = readFileSync(new URL('../.github/workflows/auftrag-zweige-raeumen.yml', import.meta.url), 'utf8')
assert.match(yml, /trocken:[\s\S]*?default: true/, 'Voreinstellung der Eingabe ist Trockenlauf')
const lauf = /run: \|\n((?: {10}.*\n?)+)/.exec(yml)?.[1]
assert.ok(lauf, 'run-Block gefunden')
const skript = lauf.split('\n').map((z) => z.slice(10)).join('\n')

const ordner = mkdtempSync(join(tmpdir(), 'raeumen-wf-'))
try {
  writeFileSync(join(ordner, 'node'), '#!/bin/sh\necho "NODE $*"\n')
  chmodSync(join(ordner, 'node'), 0o755)
  const fahre = (env) => execFileSync('bash', ['-c', skript], { env: { PATH: `${ordner}:${process.env.PATH}`, ...env }, encoding: 'utf8', timeout: 120_000 }).trim()
  const ziel = 'NODE tools/auftrag-zweige-raeumen.mjs'
  assert.equal(fahre({}), `${ziel} --trocken`, 'Eingabe fehlt')
  assert.equal(fahre({ TROCKEN: '' }), `${ziel} --trocken`, 'Eingabe leer')
  assert.equal(fahre({ TROCKEN: 'true' }), `${ziel} --trocken`, 'true')
  assert.equal(fahre({ TROCKEN: 'false' }), ziel, 'false löscht wirklich')
} finally { rmSync(ordner, { recursive: true, force: true }) }

// auftrag-privat-pruefung.yml: prüft bei opened/edited und beim nachträglichen Label `auftrag`, nicht bei anderen Labels.
const pruef = readFileSync(new URL('../.github/workflows/auftrag-privat-pruefung.yml', import.meta.url), 'utf8')
assert.match(pruef, /types: \[[^\]]*\blabeled\b[^\]]*\]/, 'Auslöser labeled')
const bedingung = /^ {4}if: (.+)$/m.exec(pruef)?.[1]
assert.ok(bedingung, 'if-Bedingung gefunden')
const auswerten = new Function('labels', 'action', 'labelName', `return ${bedingung
  .replace(/contains\(github\.event\.issue\.labels\.\*\.name, '([^']+)'\)/g, "labels.includes('$1')")
  .replace('github.event.action', 'action').replace('github.event.label.name', 'labelName')
  .replace(/([!=])=/g, '$1==')}`)
const fall = (labels, action, labelName) => auswerten(labels, action, labelName)
assert.equal(fall(['auftrag'], 'opened'), true, 'opened')
assert.equal(fall(['auftrag'], 'edited'), true, 'edited')
assert.equal(fall(['auftrag', 'rang-2'], 'labeled', 'auftrag'), true, 'nachträglich auftrag')
assert.equal(fall(['auftrag', 'rang-2'], 'labeled', 'rang-2'), false, 'anderes Label')
assert.equal(fall(['privat-verdacht'], 'labeled', 'privat-verdacht'), false, 'privat-verdacht löst nichts aus')
assert.equal(fall(['bug'], 'opened'), false, 'ohne auftrag')
console.log('auftrag-workflows: ok')
