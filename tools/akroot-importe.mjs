/**
 * Importgraph für `akroot-schreibziel.test.mjs`: welche Prüfungen erreichen über ihre Importe einen der Schreiber, die die Sonde
 * abdeckt? Eine Prüfung, die `schreibeNurOriginalton` o. ä. nur über einen Alias oder ein Zwischenmodul erreicht, nennt weder
 * `AK_ROOT` noch `schreibWurzel` und fiele aus einer Textsuche heraus. Gelesen wird mit dem Importleser von TypeScript
 * (`preProcessFile`): Alias (`import { x as y }`), Re-Export, dynamischer Import und Zeilenumbruch im Importkopf gehören dazu.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

const ENDUNGEN = ['', '.ts', '.mjs', '.js', '/index.ts']

function aufgeloest(von, spezifizierer) {
  const basis = resolve(dirname(von), spezifizierer)
  return ENDUNGEN.map((e) => basis + e).find((p) => existsSync(p) && /\.[cm]?[jt]s$/.test(p))
}

/** Relative Importe einer Datei als absolute Pfade (Pakete und Node-Module zählen nicht). */
export function relativeImporte(wurzel, datei) {
  const ts = createRequire(join(wurzel, 'package.json'))('typescript')
  const namen = ts.preProcessFile(readFileSync(datei, 'utf8'), true, true).importedFiles.map((i) => i.fileName)
  return namen.filter((n) => n.startsWith('.')).map((n) => aufgeloest(datei, n)).filter(Boolean)
}

/** Erreicht `datei` über beliebig viele relative Importe eine der `ziele` (absolute Pfade)? */
export function erreichtEinesVon(wurzel, datei, ziele) {
  const gesehen = new Set()
  const suche = (d) => {
    if (ziele.has(d)) return true
    if (gesehen.has(d)) return false
    gesehen.add(d)
    return relativeImporte(wurzel, d).some(suche)
  }
  return relativeImporte(wurzel, datei).some(suche)
}
