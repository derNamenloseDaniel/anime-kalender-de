/**
 * Test für tools/angebot-wellen-messen.mjs (Erfassungswellen je Anbieter, >= 12 Titel je Tag, Nachbartage ±1/±2): Kindprozess mit einer
 * Wegwerf-Wurzel; Eingabe als Argument und, ohne Argument, als `data/motn.json` im Arbeitsordner. Soll-Zahlen von Hand aus der Fixture gezählt.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = fileURLToPath(new URL('./angebot-wellen-messen.mjs', import.meta.url))

/** `n` Sendungen, die bei `anbieter` seit `tag` laufen. */
const sendungen = (anbieter, tag, n) => Array.from({ length: n }, () => ({ dienste: { [anbieter]: tag === null ? {} : { seit: tag } } }))

// netflix: Welle 12 am 01.03. (Monatsgrenze: -1 ist der 28.02., +2 der 03.03.), 3 am Vortag, 1 zwei Tage später, 11 am 01.05. (keine Welle, 11 < 12),
// 1 ohne `seit` (zählt nicht), eine zweite Welle am 10.01., die erst nach der ersten eingelesen wird (Ausgabe sortiert). prime: 2 Titel an einem Tag, keine Welle.
const shows = {}
let nr = 0
for (const s of [
  ...sendungen('netflix', '2026-03-01', 12),
  ...sendungen('netflix', '2026-02-28', 3),
  ...sendungen('netflix', '2026-03-03', 1),
  ...sendungen('netflix', '2026-05-01', 11),
  ...sendungen('netflix', null, 1),
  ...sendungen('netflix', '2026-01-10', 12),
  ...sendungen('prime', '2026-03-01', 2),
]) shows[`s${nr++}`] = s
shows.ohneDienste = {}

const SOLL =
  '\n== netflix: 5 Tage, 39 Titel, 2 Wellen (>=12)\n' +
  '  2026-01-10 n=12  Nachbarn -2:0 -1:0 +1:0 +2:0\n' +
  '  2026-03-01 n=12  Nachbarn -2:0 -1:3 +1:0 +2:1\n' +
  '\n== prime: 1 Tage, 2 Titel, 0 Wellen (>=12)\n'

function lauf(wurzel, args) {
  const r = spawnSync(process.execPath, [WERKZEUG, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 30_000, windowsHide: true })
  return { status: r.status, aus: r.stdout, fehler: r.stderr }
}

const wurzel = mkdtempSync(join(tmpdir(), 'angebot-wellen-'))
try {
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'motn.json'), JSON.stringify({ shows }))
  writeFileSync(join(wurzel, 'andere.json'), JSON.stringify({ shows: sendungen('disney', '2026-01-15', 12) }))

  const standard = lauf(wurzel, [])
  assert.equal(standard.status, 0, `ohne Argument liest data/motn.json (stderr: ${standard.fehler.slice(0, 200)})`)
  assert.equal(standard.aus, SOLL, 'Wellenzählung der Fixture')

  const andere = lauf(wurzel, ['andere.json'])
  assert.equal(andere.status, 0, 'mit Argument liest die genannte Datei')
  assert.equal(andere.aus, '\n== disney: 1 Tage, 12 Titel, 1 Wellen (>=12)\n  2026-01-15 n=12  Nachbarn -2:0 -1:0 +1:0 +2:0\n', 'Argument schlägt den Standardpfad')

  writeFileSync(join(wurzel, 'elf.json'), JSON.stringify({ shows: sendungen('disney', '2026-01-15', 11) }))
  assert.equal(lauf(wurzel, ['elf.json']).aus, '\n== disney: 1 Tage, 11 Titel, 0 Wellen (>=12)\n', '11 Titel an einem Tag sind keine Welle')

  const fehlt = lauf(wurzel, ['gibt-es-nicht.json'])
  assert.notEqual(fehlt.status, 0, 'fehlende Datei: Exit ≠ 0')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('angebot-wellen-messen.test: ok')
