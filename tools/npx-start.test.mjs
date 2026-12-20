/** Test zu `tools/npx-start.mjs`: Suche nach `npx-cli.js` (Windows-Lage, Linux-Lage), Rückfall mit Shell, Umgebungsvariable, Optionen. Aufruf: `node tools/npx-start.test.mjs`. */
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { npxStart } from './npx-start.mjs'

const vorher = process.env.AK_NPX_EINSTIEG
delete process.env.AK_NPX_EINSTIEG

const knoten = join('x', 'nodejs', 'node.exe')
const windows = join('x', 'nodejs', 'node_modules', 'npm', 'bin', 'npx-cli.js')
const linux = join('x', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')
const nurDiese = (...pfade) => (p) => pfade.includes(p)
const fall = (name, pruefung) => {
  pruefung()
  console.log(`  ✓ ${name}`)
}

try {
  fall('Windows-Lage: npx-cli.js neben der node.exe', () => {
    assert.deepEqual(npxStart(['-v'], {}, knoten, nurDiese(windows)), [knoten, [windows, '-v'], {}])
  })
  fall('Linux-Lage: npx-cli.js unter ../lib', () => {
    const nodeLinux = join('x', 'bin', 'node')
    assert.deepEqual(npxStart(['-v'], {}, nodeLinux, nurDiese(linux)), [nodeLinux, [linux, '-v'], {}])
  })
  fall('beide da: die Windows-Lage gewinnt', () => {
    assert.equal(npxStart([], {}, knoten, nurDiese(windows, join('x', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')))[1][0], windows)
  })
  fall('kein Einstieg: npx mit shell: true, Optionen bleiben', () => {
    assert.deepEqual(npxStart(['-y', 'p'], { cwd: 'o' }, knoten, nurDiese()), ['npx', ['-y', 'p'], { cwd: 'o', shell: true }])
  })
  fall('Einstieg gefunden: keine Shell, Optionen unverändert', () => {
    assert.deepEqual(npxStart(['a'], { cwd: 'o', timeout: 5 }, knoten, nurDiese(windows))[2], { cwd: 'o', timeout: 5 })
  })
  fall('AK_NPX_EINSTIEG ersetzt die Suche', () => {
    process.env.AK_NPX_EINSTIEG = join('t', 'attrappe.mjs')
    try {
      assert.deepEqual(npxStart(['a'], {}, knoten, nurDiese()), [knoten, [join('t', 'attrappe.mjs'), 'a'], {}])
    } finally {
      delete process.env.AK_NPX_EINSTIEG
    }
  })
  fall('mit dem echten Node: Einstieg gefunden oder Shell-Rückfall, nie beides', () => {
    const [befehl, args, optionen] = npxStart(['-v'])
    assert.ok(befehl === process.execPath ? args.length === 2 && !optionen.shell : befehl === 'npx' && optionen.shell === true)
  })
} finally {
  if (vorher !== undefined) process.env.AK_NPX_EINSTIEG = vorher
}
console.log('npx-start.test: grün')
