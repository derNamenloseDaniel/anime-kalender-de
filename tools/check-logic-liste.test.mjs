/**
 * Gegenprobe zur Listenprüfung in `tools/check-logic-alle.mjs`: Die Liste darf keine Zeile doppelt führen; die Reihenfolge ist egal
 * (Q7b: `merge=union` hängt parallele Zeilen hintereinander, jede Sortierpflicht brach daran, siehe tools/liste-union-merge.test.mjs).
 * Aufruf: node tools/check-logic-liste.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const WURZEL = resolve(import.meta.dirname, '..')
const ordner = mkdtempSync(join(tmpdir(), 'check-liste-'))

/** Fährt den Runner über eine Liste mit diesem Inhalt; `check:test` hat keine Bestand-Sperre, die Dateien selbst werden nie erreicht. */
function lauf(zeilen) {
  const liste = join(ordner, 'liste.txt')
  writeFileSync(liste, `${zeilen.join('\n')}\n`)
  const r = spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), liste, 'check:test'], { cwd: WURZEL, encoding: 'utf8' })
  return { status: r.status, text: `${r.stdout}\n${r.stderr}` }
}

try {
  const doppelt = lauf(['pipeline/check-a.ts', 'pipeline/check-b.ts', 'pipeline/check-b.ts'])
  assert.equal(doppelt.status, 1, 'Doppelzeile muss abbrechen')
  assert.match(doppelt.text, /mehrfach/, 'Doppelzeile wird als solche benannt')
  assert.match(doppelt.text, /pipeline\/check-b\.ts/, 'die Zeile wird genannt')

  const andereReihenfolge = lauf(['pipeline/check-b.ts', 'pipeline/check-a.ts'])
  assert.doesNotMatch(andereReihenfolge.text, /alphabetisch|mehrfach/, 'Reihenfolge ist egal (merge=union)')
  const echt = ['pipeline/check-adn-kuratiert-ton.ts', 'pipeline/check-adn-kuratiert.ts']
  const mitKommentar = lauf([echt[0], '# Kommentar steht mitten in der Liste', echt[1]])
  assert.doesNotMatch(mitKommentar.text, /alphabetisch|mehrfach/, 'Kommentarzeilen zählen nicht, echte Zeilen der Liste')
  const umgekehrt = lauf([...echt].reverse())
  assert.doesNotMatch(umgekehrt.text, /alphabetisch|mehrfach/, 'echte Zeilen in umgekehrter Reihenfolge sind ebenfalls in Ordnung')
  const hilfe = spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), '--help'], { cwd: WURZEL, encoding: 'utf8', timeout: 20000 })
  assert.equal(hilfe.status, 0, '--help endet mit 0')
  assert.match(hilfe.stdout, /^Aufruf:/, '--help druckt nur die Hilfe')
  assert.doesNotMatch(`${hilfe.stdout}${hilfe.stderr}`, /check:logic: /, '--help startet keinen Lauf')
  console.log('check-logic-liste.test: ok (Dublette rot, Reihenfolge egal, --help)')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
