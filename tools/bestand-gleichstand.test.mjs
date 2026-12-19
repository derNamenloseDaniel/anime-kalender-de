/**
 * Test für `tools/bestand-gleichstand.mjs` (N-710): die Wache gegen gemischten Bestand (Kopfdatei aus einem anderen Bau als `meta.json`).
 * Die Typdatei `tools/bestand-gleichstand.d.mts` beschreibt nur `bestandGleichstand`, das hier mitgeprüft wird.
 * Soll-Literale, je Rolle zwei Glieder: gleicher Stand, gemischter Stand, fehlender Stempel; dazu das Lesen aus einer Wegwerf-Wurzel und die Aufrufer (Bestandsprüfung als Kind-Prozess, Hinweis in `cls-erstladen`) gegen Wegwerf-Kulissen.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bestandGleichstand, gleichstand, tagVon } from './bestand-gleichstand.mjs'
import { bestandHinweis } from './cls-erstladen.mjs'

const wurzelRepo = resolve(import.meta.dirname, '..')

const meta = (stempel) => ({ datei: 'meta.json', stempel })
const kopf = (stempel) => ({ datei: 'datenbank-kopf.json', stempel })

// Tag eines Stempels: Berliner Tag (22:30 UTC im Winter ist schon der Folgetag), Tag bleibt Tag, alles andere null.
assert.equal(tagVon('2026-12-19T05:45:31.752Z'), '2026-12-19')
assert.equal(tagVon('2026-12-18T23:30:00Z'), '2026-12-19')
assert.equal(tagVon('2026-12-18'), '2026-12-18')
assert.equal(tagVon('gestern'), null)
assert.equal(tagVon(undefined), null)

// Gleicher Stand: derselbe Tag, und der Tag danach (Bau über Mitternacht: die Kopfdatei entsteht nach meta.json).
assert.equal(gleichstand(meta('2026-12-19T05:45:31.752Z'), kopf('2026-12-19')), null)
assert.equal(gleichstand(meta('2026-12-19T22:59:59.000Z'), kopf('2026-12-20')), null)

// Gemischter Stand: die Kopfdatei ist älter (zug 19.12.: Kopf aus PR 7322 vom 18.12., meta.json aus dem Bot-Bau vom 19.12.) oder weit jünger.
assert.deepEqual(gleichstand(meta('2026-12-19T05:45:31.752Z'), kopf('2026-12-18')), {
  art: 'gemischt',
  text: 'Bestandsdateien aus verschiedenen Bauten: datenbank-kopf.json 2026-12-18 vs meta.json 2026-12-19T05:45:31.752Z – Ursache Datenstand von zug, nicht der PR; behebt sich mit dem nächsten Nachzug main→zug',
})
assert.equal(gleichstand(meta('2026-12-17T04:00:00.000Z'), kopf('2026-12-19')).art, 'gemischt')

// Fehlender Stempel: kein Raten, eigene Meldung mit dem Namen der Datei.
assert.deepEqual(gleichstand(meta('2026-12-19T05:45:31.752Z'), kopf(undefined)), { art: 'fehlt', text: 'Baustempel fehlt oder unlesbar: datenbank-kopf.json null' })
assert.deepEqual(gleichstand(meta('kaputt'), kopf('2026-12-19')), { art: 'fehlt', text: 'Baustempel fehlt oder unlesbar: meta.json "kaputt"' })

// Lesen aus der Wurzel: gleich, gemischt, Kopfdatei fehlt.
const wurzel = mkdtempSync(join(tmpdir(), 'bestand-gleichstand-'))
try {
  const daten = join(wurzel, 'public', 'data')
  mkdirSync(daten, { recursive: true })
  writeFileSync(join(daten, 'meta.json'), JSON.stringify({ generatedAt: '2026-12-19T05:45:31.752Z' }))
  assert.equal(bestandGleichstand(wurzel).art, 'fehlt', 'ohne Kopfdatei fehlt der Stempel')
  writeFileSync(join(daten, 'datenbank-kopf.json'), JSON.stringify({ stand: '2026-12-19', titles: [] }))
  assert.equal(bestandGleichstand(wurzel), null)
  writeFileSync(join(daten, 'datenbank-kopf.json'), JSON.stringify({ stand: '2026-12-18', titles: [] }))
  assert.equal(bestandGleichstand(wurzel).art, 'gemischt')
  writeFileSync(join(daten, 'datenbank-kopf.json'), '{kaputt')
  assert.equal(bestandGleichstand(wurzel).art, 'fehlt', 'unlesbare Datei zählt als fehlender Stempel')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Verdrahtung: die Aufrufer laufen wirklich. Kulisse mit Daten, die es im echten Repo nicht gibt (Stempel 2031), damit Grün beweist, dass die Kulisse gelesen wird.
const kulisse = (kopfStand) => {
  const k = mkdtempSync(join(tmpdir(), 'bestand-kulisse-'))
  mkdirSync(join(k, 'public', 'data'), { recursive: true })
  writeFileSync(join(k, 'public', 'data', 'meta.json'), JSON.stringify({ generatedAt: '2031-03-05T05:45:31.752Z' }))
  writeFileSync(join(k, 'public', 'data', 'datenbank-kopf.json'), JSON.stringify({ stand: kopfStand, titles: [] }))
  return k
}
const URSACHE = 'Bestandsdateien aus verschiedenen Bauten: datenbank-kopf.json 2031-03-04 vs meta.json 2031-03-05T05:45:31.752Z – Ursache Datenstand von zug, nicht der PR; behebt sich mit dem nächsten Nachzug main→zug'
const GLEICH = 'Bestand: Kopfdatei und meta.json stammen aus demselben Bau'
const bestandsPruefung = (k) => {
  const lauf = spawnSync(join(wurzelRepo, 'node_modules', '.bin', 'tsx'), ['--tsconfig', join(wurzelRepo, 'tsconfig.json'), join(wurzelRepo, 'pipeline', 'check-datenbank-kopf-bestand.ts')], { cwd: k, encoding: 'utf8', timeout: 90_000 })
  return { aus: lauf.stdout.split('\n').filter(Boolean), fehler: lauf.stderr.split('\n').filter(Boolean) }
}
const gemischtK = kulisse('2031-03-04')
const gleichK = kulisse('2031-03-05')
try {
  // Bestandsprüfung (Kind-Prozess, Arbeitsordner = Kulisse): gemischt → die Ursache ist die erste Meldung; gleich → ✓-Zeile zuerst, keine Ursache.
  const gem = bestandsPruefung(gemischtK)
  assert.equal(gem.fehler[0], `  ✖ ${URSACHE}`)
  assert.equal(gem.aus.some((z) => z.includes(GLEICH)), false, 'gemischt: keine Gleichstand-Zeile')
  const gl = bestandsPruefung(gleichK)
  assert.equal(gl.aus[0], `  ✓ ${GLEICH}`)
  assert.equal(gl.fehler.some((z) => z.includes('verschiedenen Bauten')), false, 'gleich: keine Ursachenzeile')

  // Hinweis in cls-erstladen: nur bei rotem Lauf, mit dem Stand der übergebenen Wurzel.
  assert.equal(bestandHinweis(gemischtK, true), `HINWEIS: ${URSACHE}`)
  assert.equal(bestandHinweis(gemischtK, 0), null, 'grüner Lauf: kein Hinweis')
  assert.equal(bestandHinweis(gleichK, true), null, 'gleicher Stand: kein Hinweis')
} finally {
  rmSync(gemischtK, { recursive: true, force: true })
  rmSync(gleichK, { recursive: true, force: true })
}

console.log('bestand-gleichstand: alle Zusicherungen halten.')
