/** Tests für tools/test-umgebung.mjs: `ohneGh` nimmt Ordner mit `gh` aus dem PATH, lässt Zusatzvariablen und übrige Ordner stehen. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { hatGh, LEERE_BEKANNTE_WARNUNGEN, ohneGh } from './test-umgebung.mjs'

const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'test-umgebung-'))
try {
  const mitGh = path.join(wurzel, 'mit-gh')
  const mitGhExe = path.join(wurzel, 'mit-gh-exe')
  const mitGhCmd = path.join(wurzel, 'mit-gh-cmd')
  const andere = path.join(wurzel, 'andere')
  const andere2 = path.join(wurzel, 'andere2')
  for (const d of [mitGh, mitGhExe, mitGhCmd, andere, andere2]) fs.mkdirSync(d)
  fs.writeFileSync(path.join(mitGhCmd, 'gh.cmd'), '')
  fs.writeFileSync(path.join(mitGh, 'gh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 })
  fs.writeFileSync(path.join(mitGhExe, 'gh.exe'), '')
  fs.writeFileSync(path.join(andere, 'ghx'), '') // ähnlicher Name, kein gh
  fs.writeFileSync(path.join(andere2, 'git'), '')
  const node = path.dirname(process.execPath)
  const pfad = [mitGh, andere, mitGhExe, mitGhCmd, andere2].join(path.delimiter)
  const teile = (env) => env.PATH.split(path.delimiter)

  assert.equal(hatGh(mitGh), true, 'Ordner mit gh erkannt')
  assert.equal(hatGh(mitGhExe), true, 'Ordner mit gh.exe erkannt')
  assert.equal(hatGh(mitGhCmd), true, 'Ordner mit gh.cmd erkannt')
  assert.equal(hatGh(andere), false, 'ghx ist kein gh')
  assert.equal(hatGh(path.join(wurzel, 'gibt-es-nicht')), false, 'fehlender Ordner: kein gh')

  const umgebung = { PATH: pfad, HOME: '/h', LAUF_TOKEN: 'alt', GH_TOKEN: 'x' }
  const env = ohneGh({ LAUF_TOKEN: 'neu', ZUSATZ: '1' }, { umgebung })
  assert.deepEqual(teile(env), [node, andere, andere2], 'gh-Ordner raus, übrige in alter Reihenfolge, Node-Ordner vorn')
  assert.equal(env.LAUF_TOKEN, 'neu', 'Zusatzvariable überschreibt')
  assert.equal(env.ZUSATZ, '1', 'Zusatzvariable bleibt')
  assert.equal(env.HOME, '/h', 'übrige Umgebung bleibt')
  assert.equal(env.GH_TOKEN, 'x', 'nur der PATH ändert sich')
  assert.equal(umgebung.PATH, pfad, 'Eingabe bleibt unverändert')

  // Explizites `pfad`, kein Zusatz, doppelter Node-Ordner und leere Einträge
  const e2 = ohneGh({}, { umgebung: { PATH: 'egal' }, pfad: [node, '', andere].join(path.delimiter) })
  assert.deepEqual(teile(e2), [node, andere], 'Node-Ordner nicht doppelt, leerer Eintrag fällt weg')
  // Ohne Argumente: Umgebung des laufenden Prozesses, Node-Ordner vorn, kein gh-Ordner mehr
  const echt = ohneGh()
  const echtTeile = (echt.PATH ?? echt.Path).split(path.delimiter)
  assert.equal(echtTeile.includes(node), !hatGh(node), 'ohne Argumente: Node-Ordner nur ohne gh im PATH')
  assert.equal(echtTeile.includes(node) ? echtTeile[0] : node, node, 'ohne Argumente: Node-Ordner vorn')
  assert.equal(echtTeile.some(hatGh), false, 'ohne Argumente: kein Ordner mit gh')

  // Node-Ordner mit gh (Fixture, je zwei Glieder): der Ordner fehlt im PATH, sonst bliebe gh erreichbar.
  const nodeMitGh = path.join(wurzel, 'node-mit-gh')
  const nodeOhneGh = path.join(wurzel, 'node-ohne-gh')
  for (const d of [nodeMitGh, nodeOhneGh]) fs.mkdirSync(d)
  fs.writeFileSync(path.join(nodeMitGh, 'gh'), '', { mode: 0o755 })
  const mitNode = (ordner) => ohneGh({}, { umgebung: { PATH: [andere, ordner, mitGh, andere2].join(path.delimiter) }, node: path.join(ordner, 'node') })
  assert.deepEqual(teile(mitNode(nodeMitGh)), [andere, andere2], 'Node-Ordner mit gh: raus, node nur noch absolut')
  assert.deepEqual(teile(mitNode(nodeOhneGh)), [nodeOhneGh, andere, andere2], 'Node-Ordner ohne gh: vorn, genau einmal')
  assert.equal(teile(mitNode(nodeMitGh)).some(hatGh), false, 'Node-Ordner mit gh: nirgends gh')
  // Ohne PATH in der Umgebung: nur der Node-Ordner
  assert.equal(ohneGh({}, { umgebung: {} }).PATH, node, 'ohne PATH: nur Node-Ordner')
  // Windows-Schreibweise `Path` wird weitergeführt statt zweiten Schlüssel anzulegen
  const e3 = ohneGh({}, { umgebung: { Path: pfad } })
  assert.equal(e3.PATH, undefined, 'kein zweiter Schlüssel PATH')
  assert.deepEqual(e3.Path.split(path.delimiter), [node, andere, andere2], 'Path gefiltert')

  // Echter Kindprozess: mit dem PATH samt gh-Ordner läuft `gh`, mit ohneGh nicht (ENOENT), Zusatz kommt an.
  if (process.platform !== 'win32') {
    const code = "const r=require('node:child_process').spawnSync('gh',[],{encoding:'utf8'});console.log(r.error?r.error.code:'lief:'+r.status, process.env.ZUSATZ)"
    const fahre = (e) => spawnSync(process.execPath, ['-e', code], { encoding: 'utf8', env: e, timeout: 30_000 })
    const mit = fahre({ ...process.env, PATH: [node, mitGh].join(path.delimiter), ZUSATZ: 'z' })
    assert.equal(mit.stdout.trim(), 'lief:0 z', `Kontrolle: gh im PATH wird gefunden (${mit.stdout}${mit.stderr})`)
    const ohne = fahre(ohneGh({ ZUSATZ: 'z' }, { umgebung: { ...process.env, PATH: [node, mitGh].join(path.delimiter) } }))
    assert.equal(ohne.stdout.trim(), 'ENOENT z', `ohneGh: gh nicht auffindbar, Zusatz da (${ohne.stdout}${ohne.stderr})`)
  }
} finally {
  fs.rmSync(wurzel, { recursive: true, force: true })
}
// Leere Liste bekannter Warnungen (N-438): die Datei gibt es und sie ist eine leere Liste, nie die echte tools/bekannte-warnungen.json.
assert.deepEqual(JSON.parse(fs.readFileSync(LEERE_BEKANNTE_WARNUNGEN, 'utf8')), [])
assert.equal(path.basename(LEERE_BEKANNTE_WARNUNGEN), 'bekannte-warnungen-leer.json')
console.log('test-umgebung: ok')
