/**
 * Test für tools/design-klassen.d.mts: Die Typdatei beschreibt `zuViel` und `gesenkt` aus tools/design-klassen.mjs für TypeScript-Aufrufer
 * (pipeline/check-kalender-plausibilitaet-bestand.ts). Echter Typprüfer (tsc) auf einer Wegwerf-Quelle, ein Lauf:
 * - passende Nutzung übersetzt fehlerfrei (Rückgabe `string[]`, `gesenkt` liefert `number` je beliebigem Schlüssel und behält den Typ der Grenzen),
 * - jede falsche Nutzung trägt `@ts-expect-error`: wird sie nicht mehr abgewiesen, meldet tsc die überflüssige Anweisung (TS2578).
 * Ein Mutant der Typdatei (Rückgabetyp, Parametertyp, Typparameter) muss mindestens eine dieser Zeilen kippen.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsc = join(wurzel, 'node_modules', 'typescript', 'bin', 'tsc')
const ordner = mkdtempSync(join(tmpdir(), 'design-klassen-typen-'))
// Relativ zur Wegwerf-Quelle; tsc findet neben `design-klassen.mjs` die Typdatei `design-klassen.d.mts`.
const TYPDATEI = join(wurzel, 'tools', 'design-klassen.d.mts')
if (!existsSync(TYPDATEI)) throw new Error('Typdatei fehlt: ' + TYPDATEI)
const importPfad = relative(ordner, join(wurzel, 'tools', 'design-klassen.mjs')).split('\\').join('/')

const QUELLE = `import { zuViel, gesenkt } from '${importPfad}'

// Passende Nutzung.
const fehler: string[] = zuViel({ a: 1, b: 2 }, { a: 1, b: undefined })
const grenzen = { a: 3 as number | undefined, b: undefined as number | undefined }
const neu = gesenkt({ a: 1 }, grenzen)
const schluessel: string = 'zz'
const zahl: number = neu[schluessel]
const altesFeld: number | undefined = neu.b
export { fehler, zahl, altesFeld, schluessel }

// Falsche Nutzung: jede Zeile muss ein Typfehler sein.
// @ts-expect-error Rückgabe von zuViel ist eine Liste, keine Zahl
export const f1: number = zuViel({ a: 1 }, { a: 1 })
// @ts-expect-error Rückgabe von zuViel ist eine Liste aus Text, keine aus Zahlen
export const f2: number[] = zuViel({ a: 1 }, { a: 1 })
// @ts-expect-error zuViel: Zahlen als Text
export const f3 = zuViel({ a: 'x' }, { a: 1 })
// @ts-expect-error zuViel: Grenzen als Text
export const f4 = zuViel({ a: 1 }, { a: 'x' })
// @ts-expect-error zuViel: Grenze fehlt
export const f5 = zuViel({ a: 1 })
// @ts-expect-error gesenkt: Zahlen als Text
export const f6 = gesenkt({ a: 'x' }, { a: 1 })
// @ts-expect-error gesenkt: Rückgabe ist kein Text
export const f7: string = gesenkt({ a: 1 }, { a: 2 })
// @ts-expect-error gesenkt: Grenzen als Text
export const f8 = gesenkt({ a: 1 }, { a: 'x' })
// @ts-expect-error gesenkt: der Wert eines Schlüssels ist eine Zahl, kein Text
export const f9: string = gesenkt({ a: 1 }, { a: 2 }).a
`

try {
  const datei = join(ordner, 'nutzung.ts')
  writeFileSync(datei, QUELLE)
  const r = spawnSync(process.execPath, [tsc, '--noEmit', '--strict', '--target', 'es2022', '--module', 'nodenext', '--moduleResolution', 'nodenext', '--skipLibCheck', datei], {
    encoding: 'utf8',
    timeout: 120000,
    windowsHide: true,
  })
  assert.equal(r.status, 0, `Typprüfung der Nutzung muss glatt laufen:\n${r.stdout}${r.stderr}`)
  console.log('design-klassen-typen.test: 1 passende Nutzung übersetzt, 9 falsche werden abgewiesen')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
