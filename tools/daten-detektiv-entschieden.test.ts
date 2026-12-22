/** Entschiedene Funde des Seiten-Detektivs (`ohneEntschiedene`, DD-35), ihr Bestand in der Wochenwache und der echte Aufrufer `seiten-detektiv.ts`. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bekanntBefunde, festzuschreiben, ohneEntschiedene, type Bekannt } from './daten-detektiv/wache.ts'
import type { Regel } from './daten-detektiv/regel.ts'

const regel = (id: string, schluessel: string[]): Regel => ({ id, name: id, folge: 'f', geprueft: 9, treffer: schluessel.map((k) => ({ schluessel: k, text: k })) })
const bis = (ablauf: string, grund = 'nicht belegt') => ({ grund, geprueft: '2026-12-01', ablauf })
const HEUTE = '2026-12-22'
const bekannt: Bekannt = {
  'DD-35': {
    900001: bis('2027-03-22'),
    900002: bis('2026-12-22'),
    900003: bis('2026-12-21'),
    900004: bis('2027-03-22', ' '),
    900005: bis('bald'),
  },
  'DD-33': { 900001: bis('2027-03-22') },
}
const alle = ['900001', '900002', '900003', '900004', '900005', '900006']
const [dd35, dd33] = ohneEntschiedene([regel('DD-35', alle), regel('DD-33', alle)], bekannt, HEUTE)

// Gültig bis einschließlich Ablauftag; abgelaufen, ohne Grund, ohne ISO-Datum oder ohne Eintrag bleibt der Fund.
assert.deepEqual(dd35!.treffer.map((t) => t.schluessel), ['900003', '900004', '900005', '900006'])
assert.equal(dd35!.entschieden, 2)
// Nur die freigegebenen Regeln lassen sich entscheiden.
assert.deepEqual([dd33!.treffer.length, dd33!.entschieden], [6, 0])

// Wochenwache: Die Einträge sind weder tot noch abgelaufen und überstehen das Festschreiben.
const nurSeiten: Bekannt = { 'DD-35': bekannt['DD-35']! }
assert.deepEqual(bekanntBefunde([regel('DD-02', [])], nurSeiten, HEUTE), [])
assert.deepEqual(festzuschreiben([regel('DD-02', [])], nurSeiten, null), nurSeiten)
// Gegenfall: Eine andere fremde Regel bleibt „tot“.
assert.deepEqual(bekanntBefunde([], { 'DD-33': { 900001: bis('2027-03-22') } }, HEUTE), [{ art: 'tot', id: 'DD-33', schluessel: '900001' }])

// Der echte Aufrufer auf einer Wegwerf-Wurzel: drei Titel ohne deutsche Fassung, der mittlere ist entschieden.
const wurzel = mkdtempSync(join(tmpdir(), 'seiten-entschieden-'))
try {
  for (const ordner of ['data', 'public/data']) mkdirSync(join(wurzel, ordner), { recursive: true })
  const schreibe = (pfad: string, inhalt: unknown): void => writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  const titel = (id: number) => ({ id, slug: `t-${id}`, titleRomaji: `Titel ${id}`, format: 'OVA', episodes: 1, jpYear: 1990, jpEnd: '1990-01-01', studios: [], streams: [], dubConfidence: 'low' })
  schreibe('public/data/titles.json', [900001, 900002, 900003].map(titel))
  schreibe('public/data/meta.json', { generatedAt: '2026-12-22T00:00:00Z' })
  schreibe('data/detektiv-bekannt.json', { 'DD-35': { 900002: bis('2027-03-22') } })
  const skript = fileURLToPath(new URL('./seiten-detektiv.ts', import.meta.url))
  const aus = join(wurzel, 'aus.json')
  const lauf = spawnSync(process.execPath, ['--import', 'tsx', skript, '--heute', HEUTE, '--aus', aus], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 90_000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  const r = JSON.parse(readFileSync(aus, 'utf8')).regeln.find((x: { id: string }) => x.id === 'DD-35')
  assert.deepEqual(r.treffer.map((t: { schluessel: string }) => t.schluessel), ['900001', '900003'])
  assert.deepEqual([r.name.length > 0, r.folge.length > 0, r.anzahl, r.entschieden, r.geprueft, r.messung], [true, true, 2, 1, 3, false])
  assert.match(lauf.stdout, /^DD-35 .*: 2 \/ 3 \(1 entschieden\)$/m)
  assert.match(lauf.stdout, /^DD-33 .*: 0 \/ 3$/m)
  assert.match(lauf.stdout, /^DD-\d+ .* \(Messung\)$/m)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('daten-detektiv-entschieden: ok')
