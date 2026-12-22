/**
 * Test für 13 Typdateien (`tools/*.d.mts`) gegen ihre Schwester `tools/*.mjs` (Paket H, N-95):
 * netflix-zweite-kennung.d.mts, netz-sperre.d.mts, patchnotes-stempel-alter.d.mts, patchnotes-vorrat-alter.d.mts, pr-basis.d.mts,
 * pruef-bestand.d.mts, pruef-schaltung.d.mts, quarantaene.d.mts, quarantaene-kennzeichen.d.mts, quellen-fristen.d.mts, quellen-leer.d.mts, streaming-weg-zaehlen.d.mts, synchro-wartezeit.d.mts.
 * Beide Dateien werden mit dem TypeScript-Parser gelesen (nichts wird importiert, also läuft kein Werkzeug-Code):
 * - jede `export`-Deklaration der Typdatei (Funktion, Konstante) hat einen gleichnamigen Export in der `.mjs`, bei Funktionen mit gleicher Parameterzahl
 *   (mit Vorgabewert zählt der Parameter mit, wie in der Typdatei mit `?`), bei Konstanten ohne Funktionswert; reine Typen (`interface`, `type`) haben keinen Gegenwert;
 * - jeder `.mjs`-Export ist deklariert, außer er steht in UNDEKLARIERT (die Typdateien beschreiben nur, was `pipeline/` nutzt; die Liste nennt den Rest je Paar und
 *   muss genau stimmen: ein neuer undeklarierter Export oder ein inzwischen deklarierter Eintrag macht den Test rot).
 * Die Vergleichsregel `vergleiche` ist eine reine Funktion und hat eigene Fälle auf Wegwerf-Text (mindestens zwei Glieder je Rolle).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(import.meta.url)(join(wurzel, 'node_modules', 'typescript'))

/** Je Paar: Name (ohne Endung) und die Exporte der `.mjs`, die ihre Typdatei bewusst nicht beschreibt. */
const PAARE = [
  { name: 'netflix-zweite-kennung', typdatei: 'tools/netflix-zweite-kennung.d.mts', undeklariert: [] },
  { name: 'netz-sperre', typdatei: 'tools/netz-sperre.d.mts', undeklariert: [] },
  { name: 'patchnotes-stempel-alter', typdatei: 'tools/patchnotes-stempel-alter.d.mts', undeklariert: [] },
  { name: 'patchnotes-vorrat-alter', typdatei: 'tools/patchnotes-vorrat-alter.d.mts', undeklariert: [] },
  { name: 'pr-basis', typdatei: 'tools/pr-basis.d.mts', undeklariert: ['vorladeBasis'] },
  {
    name: 'pruef-bestand',
    typdatei: 'tools/pruef-bestand.d.mts',
    undeklariert: ['ausgeblendet', 'brauchtUrteil', 'eintragsInfo', 'inStichprobe', 'ladeBestand', 'ladeCartoons', 'nachRang', 'rangVon', 'sortiereListe', 'wartet'],
  },
  { name: 'pruef-schaltung', typdatei: 'tools/pruef-schaltung.d.mts', undeklariert: [] },
  { name: 'quarantaene', typdatei: 'tools/quarantaene.d.mts', undeklariert: [] },
  { name: 'quarantaene-kennzeichen', typdatei: 'tools/quarantaene-kennzeichen.d.mts', undeklariert: [] },
  { name: 'quellen-fristen', typdatei: 'tools/quellen-fristen.d.mts', undeklariert: [] },
  { name: 'quellen-leer', typdatei: 'tools/quellen-leer.d.mts', undeklariert: [] },
  { name: 'streaming-weg-zaehlen', typdatei: 'tools/streaming-weg-zaehlen.d.mts', undeklariert: [] },
  { name: 'synchro-wartezeit', typdatei: 'tools/synchro-wartezeit.d.mts', undeklariert: ['SYNCHRO_GRENZE_MINUTEN', 'holeSynchroJson', 'synchroWartende', 'synchroWartezeitZeilen'] },
]

const exportiert = (n) => (n.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
const istFunktionswert = (w) => w && (ts.isArrowFunction(w) || ts.isFunctionExpression(w))

/** Exporte einer Datei als Map Name → { art: 'funktion' | 'konstante' | 'weitergereicht', parameter?: number }; Typen (`interface`, `type`) entfallen. */
export function exporte(text, dateiname) {
  const quelle = ts.createSourceFile(dateiname, text, ts.ScriptTarget.Latest, true)
  const karte = new Map()
  for (const s of quelle.statements) {
    if (ts.isFunctionDeclaration(s) && exportiert(s) && s.name) {
      karte.set(s.name.text, { art: 'funktion', parameter: s.parameters.length })
    } else if (ts.isVariableStatement(s) && exportiert(s)) {
      for (const d of s.declarationList.declarations) {
        const f = istFunktionswert(d.initializer) ? d.initializer : d.type && ts.isFunctionTypeNode(d.type) ? d.type : null
        karte.set(d.name.text, f ? { art: 'funktion', parameter: f.parameters.length } : { art: 'konstante' })
      }
    } else if (ts.isExportDeclaration(s) && !s.isTypeOnly && s.exportClause && ts.isNamedExports(s.exportClause)) {
      for (const e of s.exportClause.elements) if (!e.isTypeOnly) karte.set(e.name.text, { art: 'weitergereicht' })
    }
  }
  return karte
}

/** Abweichungen als Text-Liste: Typdatei-Export ohne passenden `.mjs`-Export, falsche Art oder Parameterzahl, undeklarierter `.mjs`-Export außerhalb der erlaubten Liste, überholter Listeneintrag. */
export function vergleiche(typText, mjsText, erlaubtUndeklariert = []) {
  const typ = exporte(typText, 'typ.d.mts')
  const mjs = exporte(mjsText, 'werkzeug.mjs')
  const fehler = []
  for (const [name, t] of typ) {
    const m = mjs.get(name)
    if (!m) fehler.push(`${name}: in der Typdatei deklariert, aber nicht in der .mjs exportiert`)
    else if (m.art === 'weitergereicht') continue
    else if (t.art !== m.art) fehler.push(`${name}: Typdatei sagt ${t.art}, .mjs exportiert ${m.art}`)
    else if (t.art === 'funktion' && t.parameter !== m.parameter) fehler.push(`${name}: Typdatei ${t.parameter} Parameter, .mjs ${m.parameter}`)
  }
  const frei = [...mjs.keys()].filter((n) => !typ.has(n)).sort()
  for (const n of frei) if (!erlaubtUndeklariert.includes(n)) fehler.push(`${n}: in der .mjs exportiert, aber nicht deklariert (und nicht in UNDEKLARIERT)`)
  for (const n of erlaubtUndeklariert) if (!frei.includes(n)) fehler.push(`${n}: steht in UNDEKLARIERT, ist aber deklariert oder nicht mehr exportiert`)
  return fehler
}

// Fälle auf Wegwerf-Text: je Rolle mindestens zwei Glieder.
{
  const mjs = 'export function a(x, y) {}\nexport const b = (z = 1) => z\nexport const C = 3\nexport function d() {}\n'
  const typ = 'export declare function a(x: number, y: number): void\nexport declare const b: (z?: number) => number\nexport const C: number\n'
  assert.deepEqual(vergleiche(typ, mjs, ['d']), [], 'passendes Paar mit erlaubtem Rest ist glatt')
  assert.deepEqual(vergleiche(typ.replace('function a(', 'function aa('), mjs, ['d']), ['aa: in der Typdatei deklariert, aber nicht in der .mjs exportiert', 'a: in der .mjs exportiert, aber nicht deklariert (und nicht in UNDEKLARIERT)'], 'Name in der Typdatei geändert')
  assert.deepEqual(vergleiche(typ.replace('const C:', 'const CC:'), mjs, ['d']).length, 2, 'Konstantenname in der Typdatei geändert')
  assert.deepEqual(vergleiche(typ.replace('x: number, y: number', 'x: number'), mjs, ['d']), ['a: Typdatei 1 Parameter, .mjs 2'], 'Parameter der Funktion entfernt')
  assert.deepEqual(vergleiche(typ.replace('(z?: number)', '()'), mjs, ['d']), ['b: Typdatei 0 Parameter, .mjs 1'], 'Parameter des Funktionstyps entfernt')
  assert.deepEqual(vergleiche(typ, mjs.replace('function d()', 'function dd()'), ['d']), ['dd: in der .mjs exportiert, aber nicht deklariert (und nicht in UNDEKLARIERT)', 'd: steht in UNDEKLARIERT, ist aber deklariert oder nicht mehr exportiert'], 'Export der .mjs umbenannt')
  assert.deepEqual(vergleiche(typ, mjs + 'export function e() {}\nexport const f = 1\n', ['d']).length, 2, 'zwei neue undeklarierte Exporte')
  assert.deepEqual(vergleiche(typ.replace('const C: number', 'function C(): number'), mjs, ['d']), ['C: Typdatei sagt funktion, .mjs exportiert konstante'], 'Konstante als Funktion deklariert')
  assert.deepEqual(vergleiche(typ + 'export interface T { x: number }\nexport type U = string\n', mjs, ['d']), [], 'reine Typen haben keinen Gegenwert')
  assert.deepEqual(vergleiche('export declare function w(): void\n', "export { w } from './x.mjs'\n"), [], 'weitergereichter Export gilt als vorhanden')
  assert.deepEqual(vergleiche(typ, mjs, []), ['d: in der .mjs exportiert, aber nicht deklariert (und nicht in UNDEKLARIERT)'], 'ohne Erlaubnis ist der Rest ein Fehler')
}

let paare = 0
let namen = 0
for (const p of PAARE) {
  const typ = readFileSync(join(wurzel, p.typdatei), 'utf8')
  const mjs = readFileSync(join(wurzel, p.typdatei.replace(/\.d\.mts$/, '.mjs')), 'utf8')
  assert.deepEqual(vergleiche(typ, mjs, p.undeklariert), [], `${p.typdatei} und ihre .mjs weichen ab`)
  assert.ok(exporte(typ, p.typdatei).size > 0, `${p.typdatei}: keine Exporte gelesen (Parser sieht nichts)`)
  paare++
  namen += exporte(typ, p.typdatei).size
}
assert.equal(paare, 13)
console.log(`typdateien-gleich-exporte.test: ${paare} Typdateien, ${namen} deklarierte Exporte stimmen mit der .mjs überein`)
