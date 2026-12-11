/**
 * Test für tools/werkzeug-lauf-hilfe.mjs (Wegwerf-Wurzel, Kopie mit Ersetzung, Kindprozess mit Frist, Fixture-Kalenderseite):
 * Alles unter `os.tmpdir()`; das `node_modules` des Repos darf das Aufräumen nie anfassen.
 */
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { REPO, kalenderSeite, kopiere, laufe, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'

// Arbeitsverzeichnis im Temp-Ordner: ein Fehler im Prüfling, der relative Pfade schreibt, landet nicht im Repo (Mutationsprobe, 10.12.2026).
const ARBEIT = mkdtempSync(join(tmpdir(), 'werkzeug-hilfe-cwd-'))
process.chdir(ARBEIT)
process.on('exit', () => {
  process.chdir(tmpdir())
  rmSync(ARBEIT, { recursive: true, force: true })
})

const QUELLE = 'tools/werkzeug-lauf-hilfe.mjs'
const quelltext = readFileSync(join(REPO, QUELLE), 'utf8')
const anzahl = (text, teil) => text.split(teil).length - 1

// REPO ist die Wurzel dieses Repos (hier liegen Test und Quelle).
assert.ok(existsSync(join(REPO, QUELLE)) && existsSync(join(REPO, 'package.json')))

const wurzel = wegwerfWurzel('werkzeug-hilfe-test')
try {
  assert.ok(wurzel.startsWith(tmpdir()) && wurzel.includes('werkzeug-hilfe-test-'), wurzel)
  assert.ok(lstatSync(join(wurzel, 'node_modules')).isSymbolicLink(), 'node_modules ist ein Verweis')
  assert.ok(existsSync(join(wurzel, 'node_modules/playwright/package.json')), 'der Verweis zeigt aufs Repo')

  // schreibe: legt Ordner an, gibt den Pfad zurück.
  const datei = schreibe(wurzel, 'a/b/c.txt', 'inhalt')
  assert.equal(datei, join(wurzel, 'a/b/c.txt'))
  assert.equal(readFileSync(datei, 'utf8'), 'inhalt')

  // kopiere ohne Ersetzung: gleicher Inhalt am gleichen Pfad.
  const kopie = kopiere(wurzel, QUELLE)
  assert.equal(kopie, join(wurzel, QUELLE))
  assert.equal(readFileSync(kopie, 'utf8'), quelltext)

  // Ersetzung mit genau einem Treffer, anderer Zielpfad; die erste Kopie bleibt unberührt.
  assert.equal(anzahl(quelltext, 'export const REPO'), 1)
  const ersetzt = kopiere(wurzel, QUELLE, [['export const REPO', 'export const WURZEL_REPO']], 'x/neu.mjs')
  assert.equal(ersetzt, join(wurzel, 'x/neu.mjs'))
  const neu = readFileSync(ersetzt, 'utf8')
  assert.equal(anzahl(neu, 'export const WURZEL_REPO'), 1)
  assert.equal(anzahl(neu, 'export const REPO'), 0)
  assert.equal(readFileSync(kopie, 'utf8'), quelltext)

  // Ersetzungen mit `$`-Mustern im Ersatz bleiben wörtlich.
  const dollar = kopiere(wurzel, QUELLE, [['export const REPO', "export const $& $1 $'"]], 'x/dollar.mjs')
  assert.ok(readFileSync(dollar, 'utf8').includes("export const $& $1 $'"))

  // Kein Treffer oder mehrere Treffer ohne `true`: Fehler mit Zahl; mit `true` werden alle ersetzt.
  const vieleFunktionen = anzahl(quelltext, 'export function')
  assert.ok(vieleFunktionen >= 3)
  assert.throws(() => kopiere(wurzel, QUELLE, [['gibt-es-nicht-xyz', 'a']], 'x/f1.mjs'), new RegExp(`„gibt-es-nicht-xyz“ kommt 0-mal vor, erwartet genau einmal`))
  assert.throws(() => kopiere(wurzel, QUELLE, [['export function', 'a']], 'x/f2.mjs'), new RegExp(`„export function“ kommt ${vieleFunktionen}-mal vor, erwartet genau einmal`))
  assert.throws(() => kopiere(wurzel, QUELLE, [['gibt-es-nicht-xyz', 'a', true]], 'x/f3.mjs'), /kommt 0-mal vor, erwartet mindestens einmal/)
  const alle = readFileSync(kopiere(wurzel, QUELLE, [['export function', 'export async function', true]], 'x/alle.mjs'), 'utf8')
  assert.equal(anzahl(alle, 'export async function'), vieleFunktionen)
  assert.equal(anzahl(alle, 'export function'), 0)

  // Ordner werden samt Inhalt kopiert, Dateien mit Unterordnern.
  kopiere(wurzel, 'extension/manifest.json')
  assert.ok(JSON.parse(readFileSync(join(wurzel, 'extension/manifest.json'), 'utf8')).manifest_version)
  const archiv = 'tools/archiv/analyse-2026-10-02'
  kopiere(wurzel, archiv)
  assert.deepEqual(readdirSync(join(wurzel, archiv)).sort(), readdirSync(join(REPO, archiv)).sort())
  assert.equal(readFileSync(join(wurzel, archiv, 'README.md'), 'utf8'), readFileSync(join(REPO, archiv, 'README.md'), 'utf8'))

  // laufe: Exit-Code, getrennte Ausgaben, Zusammenfassung, Arbeitsverzeichnis und Umgebung.
  const skript = schreibe(wurzel, 'k/lauf.mjs', "import { basename } from 'node:path'\nconsole.log(process.env.KULISSE, basename(process.cwd()), process.argv[2])\nconsole.error('fehl')\nprocess.exit(3)")
  const r = laufe(skript, ['arg1'], { cwd: wurzel, env: { KULISSE: 'ja' } })
  assert.equal(r.code, 3)
  assert.equal(r.stdout.trim(), `ja ${basename(wurzel)} arg1`)
  assert.equal(r.stderr.trim(), 'fehl')
  assert.equal(r.aus, `${r.stdout}${r.stderr}`)
  // Ohne Argumente und Optionen; die Umgebung des Aufrufers kommt mit (nicht nur `env`), große Ausgaben (2 MiB) gehen durch.
  const ok = laufe(schreibe(wurzel, 'k/ok.mjs', "console.log('fertig', Object.keys(process.env).length > 1)"))
  assert.equal(ok.code, 0)
  assert.equal(ok.stdout, 'fertig true\n')
  const gross = laufe(schreibe(wurzel, 'k/gross.mjs', "process.stdout.write('x'.repeat(2 << 20))"), [], { cwd: wurzel })
  assert.equal(gross.code, 0)
  assert.equal(gross.stdout.length, 2 << 20)

  // laufe: Frist überschritten wirft mit dem Namen des Skripts.
  const haengt = schreibe(wurzel, 'k/haengt.mjs', 'setTimeout(() => {}, 20000)')
  assert.throws(() => laufe(haengt, [], { cwd: wurzel, frist: 400 }), (e) => e.message.startsWith(`${haengt}: `) && /ETIMEDOUT/.test(e.message))

  // kalenderSeite: Werte der Optionen stehen in der Seite; Vorgaben sind 0 und kein Fremdtest.
  const vorgabe = kalenderSeite()
  for (const teil of ['role="toolbar"', 'aria-label="Nächster Zeitraum"', 'aria-label="Voriger Zeitraum"', 'aria-controls="ak-filter"', '<button>Schließen</button>', 'class="ak-oeffnen"', 'rel="icon" href="data:,"']) {
    assert.ok(vorgabe.includes(teil), teil)
  }
  assert.ok(vorgabe.includes('i < 0;') && vorgabe.includes('if (false) {') && vorgabe.includes('setTimeout(zeige, 0)'))
  assert.ok(vorgabe.includes('(0 ? setTimeout(fn, 0) : fn())'))
  const eigen = kalenderSeite({ verzoegerungMs: 1234, arbeit: 777, fremd: true, aenderungMs: 321 })
  assert.ok(eigen.includes('i < 777;') && eigen.includes('if (true) {') && eigen.includes('setTimeout(zeige, 1234)') && eigen.includes('innerWidth === 412'))
  assert.ok(eigen.includes('(321 ? setTimeout(fn, 321) : fn())'))
} finally {
  raeumeAuf(wurzel)
  // Ein zweites Aufräumen (nichts mehr da) wirft nicht.
  raeumeAuf(wurzel)
}
assert.ok(!existsSync(wurzel), 'die Wurzel ist aufgeräumt')
assert.ok(existsSync(join(REPO, 'node_modules/playwright/package.json')), 'das node_modules des Repos bleibt')
console.log('werkzeug-lauf-hilfe.test: ok')
