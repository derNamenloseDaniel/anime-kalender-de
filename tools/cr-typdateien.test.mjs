/**
 * Test der Typdeklarationen `tools/cr-blockwahl.d.mts` und `tools/cr-katalogblock.d.mts`: Sie müssen genau die Laufzeit-Exporte
 * ihrer `.mjs`-Schwester benennen (Funktion mit gleicher Parameterzahl, Konstante mit gleichem Typ), und der Typimport muss auf
 * eine vorhandene Datei zeigen. Sonst bricht `tsc` erst beim Aufrufer (`pipeline/check-cr-*.ts`), oder ein Export bleibt untypisiert.
 * Aufruf: node tools/cr-typdateien.test.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

/** Deklarierte Laufwerte einer Typdatei: Funktionen mit Parameterzahl, Konstanten mit Typ. */
function deklariert(text) {
  const funktionen = new Map()
  for (const m of text.matchAll(/^export function (\w+)\(([^)]*)\)/gm)) {
    funktionen.set(m[1], m[2].trim() ? m[2].split(/,(?![^<{]*[>}])/).length : 0)
  }
  const konstanten = new Map([...text.matchAll(/^export const (\w+): (\w+)/gm)].map((m) => [m[1], m[2]]))
  return { funktionen, konstanten }
}

// Reine Funktion: feste Eingaben, feste Soll-Werte.
const probe = deklariert('export function a(x: number, y: Map<string, number>): void\nexport function b(): void\nexport const C: RegExp\ninterface I { f(): void }\n')
pruefe('deklariert: Funktionen mit Parameterzahl (Komma in Typargumenten zählt nicht)', JSON.stringify([...probe.funktionen]) === '[["a",2],["b",0]]')
pruefe('deklariert: Konstante mit Typ, Schnittstelle zählt nicht', JSON.stringify([...probe.konstanten]) === '[["C","RegExp"]]')

for (const typDatei of ['tools/cr-blockwahl.d.mts', 'tools/cr-katalogblock.d.mts']) {
  const name = typDatei.replace(/^tools\//, '').replace(/\.d\.mts$/, '')
  const typText = readFileSync(resolve(hier, '..', typDatei), 'utf8')
  const modul = await import(pathToFileURL(resolve(hier, `${name}.mjs`)).href)
  const { funktionen, konstanten } = deklariert(typText)
  const laufzeitFunktionen = Object.keys(modul).filter((k) => typeof modul[k] === 'function').sort()
  const laufzeitKonstanten = Object.keys(modul).filter((k) => typeof modul[k] !== 'function').sort()

  pruefe(`${name}: jede Funktion des Moduls ist deklariert, keine mehr`, JSON.stringify([...funktionen.keys()].sort()) === JSON.stringify(laufzeitFunktionen))
  pruefe(`${name}: jede Konstante des Moduls ist deklariert, keine mehr`, JSON.stringify([...konstanten.keys()].sort()) === JSON.stringify(laufzeitKonstanten))
  for (const [funktion, zahl] of funktionen) pruefe(`${name}.${funktion}: ${zahl} Parameter wie im Modul`, modul[funktion]?.length === zahl)
  for (const [konstante, typ] of konstanten) pruefe(`${name}.${konstante}: Typ ${typ} passt zum Wert`, modul[konstante]?.constructor?.name === typ)
  const importe = [...typText.matchAll(/from '([^']+)'/g)].map((m) => m[1])
  pruefe(`${name}: Typimport zeigt auf eine vorhandene Datei`, importe.length > 0 && importe.every((p) => existsSync(resolve(hier, p))))
}

if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('cr-typdateien: ok')
