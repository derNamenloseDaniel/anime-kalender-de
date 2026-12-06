// Zusicherung (tools/quellen-gesperrt.mjs samt Typdatei quellen-gesperrt.d.mts): gesperrte oder fehlerhafte Quelle ohne Erfolg seit über 7 Tagen wird Blocker (quellen-gesperrt.mjs, Verdrahtung in pipeline/check-sources.ts als Prozess).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { GESPERRT_TAGE, gesperrteQuellen } from './quellen-gesperrt.mjs'

const TAG = 86_400_000
const jetzt = Date.parse('2999-06-30T12:00:00.000Z')
const vor = (tage: number) => new Date(jetzt - tage * TAG).toISOString()
const eintrag = (tage: number, extra: object = {}) => ({ lastOk: vor(tage), lastRun: vor(0), lastCount: 0, ...extra })

assert.equal(GESPERRT_TAGE, 7, 'Schwelle laut Auftrag: 7 Tage')
assert.match(readFileSync(resolve('tools/quellen-gesperrt.d.mts'), 'utf8'), /export function gesperrteQuellen\(/, 'Typdatei deklariert die Funktion')

/* --- Rolle Blocker: Fehler/Sperre und älter als 7 Tage (je mehrere Glieder) --- */
const blocker = gesperrteQuellen(
  {
    'tv-de': eintrag(29, { lastError: 'gesperrt (HTTP 403)' }),
    'zz-sperre': eintrag(10, { gesperrt: true }),
    'zz-nie': { lastRun: vor(1), lastCount: 0, lastError: 'gesperrt (HTTP 403)' },
    'zz-knapp': eintrag(7.01, { lastError: 'Zeitüberschreitung' }),
  },
  jetzt,
)
assert.deepEqual(blocker, ['tv-de', 'zz-knapp', 'zz-nie', 'zz-sperre'], 'alle vier, nach Name sortiert')

/* --- Rolle kein Blocker: jung, gesund, genau 7 Tage (je mehrere Glieder) --- */
const keine = gesperrteQuellen(
  {
    'zz-jung-fehler': eintrag(3, { lastError: 'keine Folge mit vde gefunden' }),
    'zz-jung-sperre': eintrag(6.9, { gesperrt: true }),
    'zz-genau': eintrag(7, { lastError: 'x' }),
    'zz-gesund-alt': eintrag(40),
    'zz-gesund-neu': eintrag(0.5),
    'zz-sperre-aus': eintrag(40, { gesperrt: false }),
  },
  jetzt,
)
assert.deepEqual(keine, [], 'keine davon ist ein Blocker')
assert.deepEqual(gesperrteQuellen({ 'zz-a': eintrag(10, { gesperrt: true }) }, jetzt, 14), [], 'eigene Schwelle 14: 10 Tage reichen nicht')

/* --- Verdrahtung: check-sources.ts als Prozess, blocker.json der Kulisse --- */
const wurzel = mkdtempSync(join(tmpdir(), 'gesperrt-'))
try {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  const tage = (n: number) => new Date(Date.now() - n * TAG).toISOString() // uhr-echt: der Kind-Prozess check-sources.ts liest die echte Uhr, die Kulisse muss relativ dazu altern
  const e = (n: number, extra: object = {}) => ({ lastOk: tage(n), lastRun: tage(0), lastCount: 5, ...extra })
  /* Frist-Namen aus FRISTEN: tv-de 30, adn-catalog 9, toggo 3, link-check 9 — die ersten beiden sind noch nicht „stumm“. */
  writeFileSync(
    join(wurzel, 'data', ['source', 'health.json'].join('-')),
    JSON.stringify({
      'tv-de': { ...e(29), lastCount: 0, lastError: 'gesperrt (HTTP 403)' },
      'adn-catalog': e(8, { gesperrt: true }),
      toggo: e(1, { lastError: 'Zeitüberschreitung' }),
      'link-check': e(5, { gesperrt: true }),
      anisearch: e(0.5),
      /* Stumm nach Frist, ohne Fehler: bleibt Blocker wie bisher (Frist 9 bzw. 21). */
      cinestar: e(12),
      'cr-einzelwerke': e(25),
    }),
  )
  const lauf = spawnSync(process.execPath, ['--import', 'tsx', resolve('pipeline/check-sources.ts')], {
    env: { ...process.env, AK_ROOT: wurzel },
    encoding: 'utf8',
    timeout: 60_000,
    windowsHide: true,
  })
  const ausgabe = `${lauf.stdout}${lauf.stderr}`
  assert.equal(lauf.status, 0, `Prozess lief durch: ${ausgabe}`)
  const datei = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'blocker.json'), 'utf8')) as { eintraege: { art: string; quelle: string; titel: string; text: string }[] }
  assert.deepEqual(datei.eintraege.map((b) => b.quelle), ['adn-catalog', 'cinestar', 'cr-einzelwerke', 'tv-de'], 'zwei Frist-Stumme und die zwei gesperrten, nach Name sortiert')
  assert.ok(datei.eintraege.every((b) => b.art === 'quelle-stumm'), 'bestehende Blocker-Form')
  assert.match(datei.eintraege.find((b) => b.quelle === 'tv-de')!.text, /gesperrt \(HTTP 403\)/, 'Text nennt die Sperre')
  assert.match(ausgabe, /Stumme Quellen: adn-catalog, cinestar, cr-einzelwerke, tv-de\./, 'Abschlusszeile nennt alle vier')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('quellen-gesperrt: ok')
