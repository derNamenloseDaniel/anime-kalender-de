/**
 * `SPERRE_ZUSATZ` in tools/bestand-sperre.cjs (22.12.2026): sperrt genau die genannten Dateien und Ordner des echten Repos, für jede Leseart, und
 * lässt ähnliche Namen, Attrappen im Temp-Ordner und Läufe ohne die Variable in Ruhe. Verdrahtung in `tests-alle`: tools/sperre-in-tests-alle.test.mjs.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sperreUmgebung } from './sperre-umgebung.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const attrappe = mkdtempSync(join(tmpdir(), 'sperre-zusatz-'))
const ZUSATZ = ['tools/zweig-kategorien.mjs', 'tools/zweig-kategorien.test', 'shared']

/** Führt `code` im Repo unter der Sperre aus: 'gesperrt', 'frei' oder der fremde Fehler. */
function lies(code, zusatz = ZUSATZ) {
  const text = `import fs from 'node:fs'; try { await (async () => { ${code} })(); console.log('frei') } catch (e) { console.log(/als ungelesen/.test(e.message) ? 'gesperrt' : e.message) }`
  const p = spawnSync(process.execPath, ['--input-type=module', '-e', text], { cwd: wurzel, env: sperreUmgebung('', '', zusatz), encoding: 'utf8', windowsHide: true, timeout: 30_000 })
  assert.equal(p.status, 0, p.stderr)
  return p.stdout.trim()
}

try {
  mkdirSync(join(attrappe, 'shared'))
  writeFileSync(join(attrappe, 'shared/time.ts'), 'x')
  const datei = JSON.stringify(join(wurzel, 'tools/zweig-kategorien.mjs'))
  for (const [name, code, soll] of [
    ['Datei, relativer Pfad', "fs.readFileSync('tools/zweig-kategorien.mjs')", 'gesperrt'],
    ['Datei, absoluter Pfad', `fs.readFileSync(${datei})`, 'gesperrt'],
    ['Datei als URL', `fs.readFileSync(new URL(${JSON.stringify(pathToFileURL(join(wurzel, 'tools/zweig-kategorien.mjs')).href)}))`, 'gesperrt'],
    ['Umweg über ..', "fs.readFileSync('docs/../tools/zweig-kategorien.mjs')", 'gesperrt'],
    ['Datei im gesperrten Ordner', "fs.readFileSync('shared/time.ts')", 'gesperrt'],
    ['gesperrter Ordner selbst', "fs.readdirSync('shared')", 'gesperrt'],
    ['Promise-Leser', "await fs.promises.readFile('shared/time.ts')", 'gesperrt'],
    ['ähnlicher Dateiname', "fs.readFileSync('tools/zweig-kategorien.test.mjs')", 'frei'],
    ['Nachbarordner', "fs.readdirSync('tools')", 'frei'],
    ['gleicher Pfad in einer Attrappe', `fs.readFileSync(${JSON.stringify(join(attrappe, 'shared/time.ts'))})`, 'frei'],
    ['Lesen über einen Dateideskriptor', "fs.readFileSync(fs.openSync('package.json'))", 'frei'],
  ]) assert.equal(lies(code), soll, name)
  assert.equal(lies("fs.readFileSync('shared/time.ts')", []), 'frei', 'ohne SPERRE_ZUSATZ ist nichts zusätzlich gesperrt')
  assert.match(lies("fs.readFileSync('public/data/titles.json')"), /darf den gebauten Bestand nicht lesen/, 'die Bestandssperre gilt daneben weiter')
  console.log('sperre-zusatz.test: ok (13 Fälle)')
} finally {
  rmSync(attrappe, { recursive: true, force: true })
}
