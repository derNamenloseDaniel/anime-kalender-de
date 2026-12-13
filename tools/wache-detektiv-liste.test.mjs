// Wochenwache und Bekannt-Liste des Daten-Detektivs: die Mängel der Liste (tot, abgelaufen, unvollständig) erscheinen als Befund,
// eine saubere Liste nicht. Läuft den echten Aufrufer (wache-woechentlich.mjs) mit Ersatzskript für den Detektiv.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { legeGhAttrappe } from './gh-attrappe.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

const tools = fileURLToPath(new URL('.', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'wache-liste-'))
const wurzel = mkdtempSync(join(tmpdir(), 'wache-liste-w-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  for (const f of ['wache-woechentlich.mjs', 'wache-fristen.mjs', 'wache-stand.mjs', 'kind-mit-limit.mjs']) copyFileSync(join(tools, f), join(wurzel, 'tools', f))
  const schnell = join(dir, 'schnell.mjs')
  writeFileSync(schnell, 'process.exit(1)\n')
  const env = { ...process.env, ...legeGhAttrappe(dir), WACHE_LIMIT_MS: '5000', WACHE_WIEDERHOLUNG_PAUSE_MS: '0', npm_config_offline: 'true', WACHE_GH_SKRIPT: schnell }
  const wache = (ausgabe) => {
    const skript = join(dir, 'detektiv.mjs')
    writeFileSync(skript, `console.log('Rauschen vorweg')\nconsole.log(${JSON.stringify(JSON.stringify(ausgabe))})\n`)
    const r = spawnSync(process.execPath, [join(wurzel, 'tools', 'wache-woechentlich.mjs'), '--trocken'], { cwd: wurzel, encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...env, WACHE_DETEKTIV_SKRIPT: skript } })
    assert.equal(r.status, 0, `Wochenwache endet mit 0: ${r.stderr}`)
    return `${r.stdout}${r.stderr}`
  }

  const mit = wache({
    neu: [],
    liste: [
      { art: 'tot', id: 'DD-16', schluessel: 'alt-1' },
      { art: 'tot', id: 'DD-16', schluessel: 'alt-2' },
      { art: 'abgelaufen', id: 'DD-02', schluessel: 'a1' },
      { art: 'unvollstaendig', id: 'DD-24', schluessel: 'u1' },
    ],
  })
  assert.match(mit, /Bekannt-Liste: 4 Mängel/)
  assert.match(mit, /Daten-Detektiv: Bekannt-Liste hat 4 Mängel \(2 tot, 1 abgelaufen, 1 unvollständig\), z\. B\. DD-16 alt-1 \(tot\) \| DD-16 alt-2 \(tot\) \| DD-02 a1 \(abgelaufen\)/)

  const ohne = wache({ neu: [], liste: [] })
  assert.match(ohne, /Bekannt-Liste: 0 Mängel/)
  assert.doesNotMatch(ohne, /Bekannt-Liste hat/)
} finally {
  rmSync(dir, { recursive: true, force: true })
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('wache-detektiv-liste.test: ok')
