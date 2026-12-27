/**
 * Fehlt `sudo -n`, ist ein Kapseltest nur in der Kette rot (`brauchtKapsel` in tools/zug-ratschen-kulisse.mjs): Fiele `sudo` auf dem Läufer weg, meldeten sonst alle
 * Kapseltests grün, ohne etwas geprüft zu haben. Läuft als Kindprozess mit leerem PATH, braucht also selbst kein `sudo`. Aufruf: node tools/zug-ratschen-kulisse.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const KULISSE = pathToFileURL(join(import.meta.dirname, 'zug-ratschen-kulisse.mjs')).href
const leer = mkdtempSync(join(tmpdir(), 'ohne-sudo-'))
const PROBE = join(leer, 'probe.mjs')

/** Ein Kapseltest „probe“, der hinter `brauchtKapsel` „weiter“ schreibt, ohne `sudo` im PATH. */
function ohneSudo(ci) {
  writeFileSync(PROBE, `import { brauchtKapsel } from ${JSON.stringify(KULISSE)}\nbrauchtKapsel('probe')\nconsole.log('weiter')`)
  const { CI: _, ...rest } = process.env
  const env = { ...rest, PATH: leer, ...(ci === undefined ? {} : { CI: ci }) }
  const r = spawnSync(process.execPath, [PROBE], { encoding: 'utf8', timeout: 60_000, env })
  return { exit: r.status, weiter: r.stdout.includes('weiter'), warnung: r.stderr.includes('⚠ WARNUNG probe: NICHT GEPRÜFT'), genannt: r.stderr.includes('probe: NICHT GEPRÜFT') }
}

try {
  if (process.platform === 'win32') console.warn('⚠ WARNUNG zug-ratschen-kulisse.test: NICHT GEPRÜFT, die Kapsel gibt es nur unter Linux')
  else {
    assert.deepEqual(ohneSudo('true'), { exit: 1, weiter: false, warnung: false, genannt: true }, 'in der Kette rot, mit Grund')
    const warnt = { exit: 0, weiter: false, warnung: true, genannt: true }
    assert.deepEqual(ohneSudo(undefined), warnt, 'ohne CI (Nacht-Merger, von Hand): Warnung, Exit 0, nichts als geprüft gemeldet')
    assert.deepEqual(ohneSudo('false'), warnt, 'nur CI=true zählt als Kette')
    console.log('zug-ratschen-kulisse.test: fehlendes sudo ist in der Kette rot, sonst eine Warnung')
  }
} finally {
  rmSync(leer, { recursive: true, force: true })
}
