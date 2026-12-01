/**
 * Tests legen den Zug-Schalter fest, statt die eingecheckte tools/zug-aktiv.json zu lesen: sonst kippen sie, sobald
 * Daniel den Schalter umlegt (PR 5628, 01.12.2026). Schreibt die Stellung in einen eigenen Wegwerf-Ordner und setzt
 * `ZUG_SCHALTER_DATEI`; Kindprozesse mit geerbter Umgebung lesen dieselbe Datei. Wächter: tools/zug-schalter-tests.mjs.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export function schalterFest(aktiv, env = process.env) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'zug-schalter-'))
  const datei = path.join(ordner, 'zug-aktiv.json')
  fs.writeFileSync(datei, JSON.stringify({ aktiv }))
  process.once('exit', () => fs.rmSync(ordner, { recursive: true, force: true }))
  env.ZUG_SCHALTER_DATEI = datei
  return datei
}
