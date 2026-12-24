/**
 * Test zu `tools/eslint-datei-url-pfad.mjs`: jede Form, in der `.pathname` einer file:-Adresse als Pfad taugen soll, ist ein Fund,
 * Web-Adressen sind keiner. Den echten Aufrufer prüft tools/stumme-pfade.test.mjs.
 */
import assert from 'node:assert/strict'
import tsParser from '@typescript-eslint/parser'
import { Linter } from 'eslint'
import pfad, { REGEL } from './eslint-datei-url-pfad.mjs'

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

console.log(`✓ datei-url-pathname: ${Object.keys(FUNDE).length} Formen gefunden, ${Object.keys(KEINE).length} Gegenfälle still`)
