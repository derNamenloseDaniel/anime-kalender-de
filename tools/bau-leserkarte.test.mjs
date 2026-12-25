/**
 * Test zu `tools/bau-leserkarte.mjs` und der Sonde `tools/bau-leserkarte.cjs`: Ein Kindprozess unter der Sonde liest und schreibt in einer
 * Wegwerf-Wurzel; die Karte nennt genau die Lesungen vor dem ersten Schreiben, samt Aufrufstelle, auch für Verzeichnis und `existsSync`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { leseAufzeichnung, vorstandLeser } from './bau-leserkarte.mjs'

const hier = dirname(fileURLToPath(import.meta.url))
const ordner = ['public', 'data'].join('/')

// Reine Auswertung: Lesen nach dem Schreiben und Schreiben selbst sind kein Vorstand.
assert.deepEqual(
  vorstandLeser([
    { art: 'lesen', pfad: 'x/a.json', vorGeschrieben: false, wo: 'pipeline/a.ts:1' },
    { art: 'lesen', pfad: 'x/b.json', vorGeschrieben: true, wo: 'pipeline/b.ts:2' },
    { art: 'schreiben', pfad: 'x/c.json', vorGeschrieben: false, wo: 'pipeline/c.ts:3' },
    { art: 'lesen', pfad: 'x/a.json', vorGeschrieben: false, wo: 'pipeline/a.ts:1' },
  ]),
  ['x/a.json ← pipeline/a.ts:1 (lesen)'],
)

const wurzel = mkdtempSync(join(tmpdir(), 'leserkarte test ü-'))
try {
  mkdirSync(join(wurzel, ordner, 'voices'), { recursive: true })
  mkdirSync(join(wurzel, 'pipeline'), { recursive: true })
  writeFileSync(join(wurzel, ordner, 'alt.json'), '[]')
  writeFileSync(join(wurzel, ordner, 'neu.json'), '[]')
  writeFileSync(join(wurzel, ordner, 'per url.json'), '[]')
  writeFileSync(
    join(wurzel, 'pipeline', 'probe.cjs'),
    [
      "const fs = require('node:fs')",
      `const d = ${JSON.stringify(join(wurzel, ordner))}`,
      "fs.readFileSync(d + '/alt.json', 'utf8')",
      "fs.writeFileSync(d + '/neu.json', '[1]')",
      "fs.readFileSync(d + '/neu.json', 'utf8')",
      "fs.readdirSync(d + '/voices')",
      "fs.existsSync(d + '/fehlt.json')",
      "fs.readFileSync(process.argv[1], 'utf8')",
      // Lesen über eine file:-Adresse (wie `readFileSync(new URL(…))`) zählt wie der Pfad, auch mit Leerzeichen und Umlaut im Ordner.
      "fs.readFileSync(require('node:url').pathToFileURL(d + '/per url.json'), 'utf8')",
    ].join('\n'),
  )
  const log = join(wurzel, 'zugriffe.jsonl')
  const r = spawnSync(process.execPath, ['--require', join(hier, 'bau-leserkarte.cjs'), join(wurzel, 'pipeline', 'probe.cjs')], {
    cwd: wurzel,
    env: { ...process.env, BAU_LESERKARTE_LOG: log, BAU_LESERKARTE_ORDNER: ordner, BAU_LESERKARTE_WURZEL: wurzel },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
  })
  assert.equal(r.status, 0, r.stderr)
  const karte = vorstandLeser(leseAufzeichnung(readFileSync(log, 'utf8')))
  assert.deepEqual(karte, [
    `${ordner}/alt.json ← pipeline/probe.cjs:3 (lesen)`,
    `${ordner}/fehlt.json ← pipeline/probe.cjs:7 (existiert)`,
    `${ordner}/per url.json ← pipeline/probe.cjs:9 (lesen)`,
    `${ordner}/voices ← pipeline/probe.cjs:6 (verzeichnis)`,
  ])
  // Ohne die beiden Variablen tut die Sonde nichts: kein Log.
  const aus = spawnSync(process.execPath, ['--require', join(hier, 'bau-leserkarte.cjs'), join(wurzel, 'pipeline', 'probe.cjs')], {
    cwd: wurzel,
    env: { ...process.env, BAU_LESERKARTE_LOG: '', BAU_LESERKARTE_ORDNER: '' },
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60000,
  })
  assert.equal(aus.status, 0, aus.stderr)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('✓ bau-leserkarte: Auswertung, Sonde (lesen, existiert, Verzeichnis, schreiben, file:-Adresse), Aus-Schalter')
