/**
 * Test für `tools/icon-kennung.d.mts`: Die Typdatei muss genau die Ausfuhren von `icon-kennung.mjs` beschreiben
 * (gleiche Namen, gleiche Parameterzahl), und die Rückgabeformen, die sie verspricht, muss die Laufzeit liefern.
 * Die Typdatei hat keine Laufzeit, sie wird nur von `tsc` gelesen; ohne diesen Test fiele ein Auseinanderlaufen erst in einem Aufrufer auf.
 * Wegwerf-Ordner unter tmpdir; kein Netz.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as icons from './icon-kennung.mjs'

const ordnerTools = dirname(fileURLToPath(import.meta.url))

/** Ausfuhren der Typdatei: Map Name → { parameter, rueckgabe }. */
function ausfuhren(text) {
  const karte = new Map()
  for (const m of text.matchAll(/^export function (\w+)\(([^)]*)\):\s*(.+?)\s*$/gm)) {
    karte.set(m[1], { parameter: m[2].split(',').map((p) => p.trim()).filter(Boolean), rueckgabe: m[3] })
  }
  return karte
}

const typ = ausfuhren(readFileSync(join(ordnerTools, 'icon-kennung.d.mts'), 'utf8'))

// 1. Die Lesehilfe an festen Werten.
assert.deepEqual([...ausfuhren('export function a(x: string, y: number): string[]\nexport function b(): void\n')], [['a', { parameter: ['x: string', 'y: number'], rueckgabe: 'string[]' }], ['b', { parameter: [], rueckgabe: 'void' }]])

// 2. Namen und Parameterzahl stimmen mit der Laufzeit überein.
assert.deepEqual([...typ.keys()].sort(), ['iconKennung', 'iconKennungen', 'iconMaengel', 'iconSeitenMaengel', 'versioniereIcons'], 'die Typdatei beschreibt genau die fünf Ausfuhren')
assert.deepEqual(Object.keys(icons).sort(), [...typ.keys()].sort(), 'jede Ausfuhr der Laufzeit hat einen Typ und umgekehrt')
for (const [name, t] of typ) assert.equal(icons[name].length, t.parameter.length, `${name}: Parameterzahl wie in der Typdatei`)

// 3. Die Rückgabeformen stimmen zur Laufzeit.
const rueckgaben = Object.fromEntries([...typ].map(([n, t]) => [n, t.rueckgabe]))
assert.deepEqual(rueckgaben, { iconKennung: 'string', versioniereIcons: 'string', iconMaengel: 'string[]', iconSeitenMaengel: 'string[]', iconKennungen: "import('vite').Plugin" }, 'die versprochenen Rückgabetypen')

const wurzel = mkdtempSync(join(tmpdir(), 'icon-typen-'))
try {
  mkdirSync(join(wurzel, 'icons'), { recursive: true })
  writeFileSync(join(wurzel, 'icons', 'a.png'), 'inhalt-a')
  writeFileSync(join(wurzel, 'seite.html'), '<link href="/icons/a.png">')
  assert.equal(typeof icons.iconKennung(join(wurzel, 'icons', 'a.png')), 'string', 'iconKennung liefert Text')
  assert.match(icons.iconKennung(join(wurzel, 'icons', 'a.png')), /^[0-9a-f]{8}$/)
  const neu = icons.versioniereIcons('<link href="/icons/a.png">', wurzel)
  assert.equal(typeof neu, 'string', 'versioniereIcons liefert Text')
  assert.match(neu, /\/icons\/a\.png\?v=[0-9a-f]{8}"/)
  const mangel = icons.iconMaengel('<link href="/icons/a.png">', wurzel, 'x.html')
  assert.ok(Array.isArray(mangel) && mangel.length === 1 && typeof mangel[0] === 'string', 'iconMaengel liefert eine Liste von Texten')
  const seiten = icons.iconSeitenMaengel(wurzel, ['seite.html', 'fehlt.html'])
  assert.deepEqual(seiten, ['seite.html: /icons/a.png ohne ?v=', 'fehlt.html: Datei fehlt'], 'iconSeitenMaengel liefert eine Liste von Texten')
  const plugin = icons.iconKennungen(wurzel)
  assert.equal(plugin.name, 'icon-kennungen', 'iconKennungen liefert ein Vite-Plugin mit Namen')
  assert.equal(typeof plugin.transformIndexHtml, 'function')
  assert.equal(typeof plugin.configResolved, 'function')
  assert.equal(typeof plugin.closeBundle, 'function')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('icon-kennung-typen.test: ok (Namen, Parameterzahl, Rückgabeformen von icon-kennung.d.mts)')
