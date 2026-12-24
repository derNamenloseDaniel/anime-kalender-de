/**
 * Test zu `tools/eslint-datei-url-pfad.mjs`: jede Form, in der `.pathname` einer file:-Adresse als Pfad taugen soll, ist ein Fund,
 * Web-Adressen sind keiner. Dazu der echte Aufrufer: tools/stumme-pfade.mjs macht den Fund rot, auch trotz Ratschen-Grenze.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tsParser from '@typescript-eslint/parser'
import { Linter } from 'eslint'
import pfad, { REGEL } from './eslint-datei-url-pfad.mjs'
import { LIMIT_TEST_MS } from './kind-mit-limit.mjs'

const linter = new Linter({ configType: 'flat' })
const konfig = [{ files: ['**/*.ts'], languageOptions: { parser: tsParser }, plugins: { pfad }, rules: { [REGEL]: 'error' } }]
const zeilen = (code) => linter.verify(code, konfig, { filename: 'x.ts' }).map((m) => (assert.equal(m.ruleId, REGEL, m.message), m.line))

const FUNDE = {
  direkt: "readFileSync(new URL('../data/a.json', import.meta.url).pathname)",
  modul: 'const p = new URL(import.meta.url).pathname',
  prozess: 'const p = pathToFileURL(datei).pathname',
  qualifiziert: 'const p = url.pathToFileURL(datei).pathname',
  konstante: "const WURZEL = new URL('..', import.meta.url)\nreaddirSync(WURZEL.pathname)",
  kette: "const WURZEL = new URL('..', import.meta.url)\nconst DATEN = new URL('data/', WURZEL)\nreaddirSync(DATEN.pathname)",
  spaeter: "let u\nu = new URL('a', import.meta.url)\nexistsSync(u.pathname)",
  vorgabe: "function f(wurzel = new URL('..', import.meta.url)) { return wurzel.pathname }",
  weiche: "const u = x ? new URL('a', import.meta.url) : new URL('b', import.meta.url)\nu.pathname",
  oder: "const u = eigen ?? new URL('a', import.meta.url)\nu.pathname",
  nurZweiterZweig: "const u = x ? eigen : new URL('b', import.meta.url)\nu.pathname",
  nurErsterZweig: "const u = x ? new URL('a', import.meta.url) : eigen\nu.pathname",
  instanzKurz: 'const q = p instanceof URL && p.pathname',
  zerlegt: "const { pathname } = new URL('a', import.meta.url)",
  klammer: "const { pathname: p } = pathToFileURL(a)",
  eckig: "new URL('a', import.meta.url)['pathname']",
  typ: "(new URL('a', import.meta.url) as URL)!.pathname",
  festeFileAdresse: "new URL('file:///tmp/a').pathname",
  relativZuFile: "new URL('b', 'file:///tmp/a/').pathname",
  instanz: "const lies = (p) => relativ(p instanceof URL ? p.pathname.replace(/^\\//, '') : p)",
  instanzUnd: 'if (p && p instanceof URL) nimm(p.pathname)',
}
for (const [name, code] of Object.entries(FUNDE)) assert.equal(zeilen(code).length, 1, `Fund: ${name}`)
assert.deepEqual(zeilen("a()\nconst u = new URL('a', import.meta.url)\n\nreadFileSync(u.pathname)"), [4], 'Zeile des Zugriffs, nicht der Adresse')

const KEINE = {
  seite: 'location.pathname + window.location.pathname',
  abruf: 'const p = new URL(request.url).pathname',
  fest: "new URL('https://beispiel.test/a').pathname",
  relativZuWeb: "const BASIS = new URL('https://beispiel.test/')\nnew URL('a', BASIS).pathname",
  absolutTrotzFileBasis: "new URL('https://beispiel.test/a', import.meta.url).pathname",
  richtig: "fileURLToPath(new URL('..', import.meta.url))",
  direktGelesen: "readFileSync(new URL('a', import.meta.url), 'utf8')",
  andereEigenschaft: "new URL('a', import.meta.url).href",
  anderesModul: "const u = new URL('a', import.meta.url)\nfunction f(u) { return u.pathname }",
  andererZweig: 'p instanceof URL ? nimm(p) : p.pathname',
  andererName: 'q instanceof URL ? p.pathname : p',
  text: "pruefe('readFileSync(new URL(\\'a\\', import.meta.url).pathname)')",
  kreis: 'let a\nlet b = a\na = b\na.pathname',
}
for (const [name, code] of Object.entries(KEINE)) assert.deepEqual(zeilen(code), [], `kein Fund: ${name}`)

// Echter Aufrufer: Fund in den vier Ordnern und in extension/ bzw. .claude/hooks ist rot, ohne Ratsche.
const tools = dirname(fileURLToPath(import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'datei url pfad-'))
try {
  const schreibe = (datei, text) => {
    mkdirSync(dirname(join(wurzel, datei)), { recursive: true })
    writeFileSync(join(wurzel, datei), text)
  }
  const lauf = (...optionen) =>
    spawnSync(process.execPath, [join(tools, 'stumme-pfade.mjs'), '--wurzel', wurzel, '--grenzen', join(wurzel, 'g.json'), '--git', wurzel, ...optionen], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: LIMIT_TEST_MS,
    })
  writeFileSync(join(wurzel, 'g.json'), JSON.stringify({ code: { 'pipeline/a.ts': 5 }, workflows: {} }))
  schreibe('pipeline/sauber.ts', "export const p = location.pathname\n")
  // Skript mit `with` (wie die Erweiterung): muss lesbar sein.
  schreibe('extension/netz.js', "with (self) { const u = location.pathname; const f = 'file:' }\n")
  assert.equal(lauf().status, 0, 'nur Web-Adressen: grün')

  schreibe('pipeline/a.ts', "export const p = new URL('..', import.meta.url).pathname\n")
  schreibe('extension/b.test.cjs', "const { pathToFileURL } = require('node:url')\nmodule.exports = pathToFileURL(__filename).pathname\n")
  schreibe('.claude/hooks/c.mjs', "\nexport const p = new URL(import.meta.url).pathname\n")
  const rot = lauf()
  assert.equal(rot.status, 1, rot.stdout)
  for (const stelle of ['pipeline/a.ts:1', 'extension/b.test.cjs:2', '.claude/hooks/c.mjs:2']) assert.ok(rot.stderr.includes(`  ${stelle}\n`), `${stelle}: ${rot.stderr}`)
  assert.match(rot.stderr, /fileURLToPath/)
  assert.doesNotMatch(rot.stderr, /stumme catch/, 'kein Ratschen-Fund daraus')
  assert.match(lauf('--liste').stdout, /^pipeline\/a\.ts:1 pfad\/datei-url-pathname$/m)
  assert.equal(lauf('--festschreiben').status, 1, 'Festschreiben bleibt rot')
  assert.equal(lauf('--dateien', 'pipeline/a.ts').status, 1, 'Vorprüfung sieht den Fund')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`✓ datei-url-pathname: ${Object.keys(FUNDE).length} Formen gefunden, ${Object.keys(KEINE).length} Gegenfälle still, rot im Lauf von stumme-pfade`)
