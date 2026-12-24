/**
 * **Eine fällige Netflix-Staffel bleibt im Stand, bis sie nach dem Fälligkeitstag gemeldet ist** (24.12.2026).
 *
 * Anlass: Die Erweiterung zeigte bei Netflix nichts Offenes, während die Liste Ranma (Staffel 3), Blue Box (Staffel 2) und Steel Ball Run
 * (Staffel 2) führte. Die Netflix-Liste nennt `seit` je Staffel, `tools/pruefstand.mjs` las es nur am Titel, und die Staffeln gab es nur bei
 * `laut: 'anbieter-gerechnet'` mit. Ohne beides deckte jede alte Meldung das Ziel (`worker/src/pruefung-gedeckt.ts`).
 *
 * Kette: Paketliste → `tools/pruefstand.mjs` (echter Lauf) → `netflixZiele` und `istGedeckt` im Worker. Kennungen ab 900001 sind erfunden.
 *
 * Aufruf: `node tools/netflix-stand-staffel-seit.test.mjs`
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istGedeckt, netflixZiele } from '../worker/src/pruefung-gedeckt.ts'

const staffel = (nr, dazu = {}) => ({ nr, id: 900000 + nr, name: `Staffel ${nr}`, folgen: 12, film: false, offen: true, zustand: 'melden', ...dazu })
const paket = {
  900001: { titel: 'Neue Staffel nie gemeldet', laut: 'anbieter', staffeln: [staffel(1, { offen: false }), staffel(2)] },
  900002: { titel: 'Wiedervorlage je Staffel', laut: 'anbieter', staffeln: [staffel(2, { seit: '2026-11-15' }), staffel(3, { seit: '2026-12-24' })] },
  900003: { titel: 'Eigene Zählung', staffeln: [staffel(4, { seit: '2026-11-15' })] },
  900004: { titel: 'Geschlossene Staffel mit seit', laut: 'anbieter', staffeln: [staffel(1, { offen: false, seit: '2026-12-20' }), staffel(2, { seit: '2026-11-15' })] },
  900005: { titel: 'Gerechnet', laut: 'anbieter-gerechnet', staffeln: [staffel(2)] },
  900006: { titel: 'Ohne Fälligkeit, eigene Zählung', staffeln: [staffel(3)] },
}

function standAusPaket() {
  const wurzel = mkdtempSync(join(tmpdir(), 'netflix-stand-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  try {
    for (const p of ['titles', 'cartoons', 'releases']) schreibe(`public/data/${p}.json`, [])
    for (const p of ['anbieter-staffeln', 'link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${p}.json`, {})
    schreibe('data/pruefliste-regeln.json', { erweitert: true })
    schreibe('data/dub-confirmed.yaml', '[]\n')
    schreibe('extension/offene-netflix.js', `globalThis.AK_OFFENE_TITEL = ${JSON.stringify(paket)}\n`)
    const lauf = spawnSync(process.execPath, [fileURLToPath(new URL('./pruefstand.mjs', import.meta.url))], {
      env: { ...process.env, AK_ROOT: wurzel },
      encoding: 'utf8',
      timeout: 60000,
    })
    assert.equal(lauf.status, 0, lauf.stderr.slice(0, 400))
    return JSON.parse(readFileSync(join(wurzel, 'public/data/pruefstand.json'), 'utf8')).anbieter
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const ziele = new Map(netflixZiele(standAusPaket()).map((z) => [Number(z.url.split('/').pop()), z]))
const gedeckt = (id, ...paare) => istGedeckt(ziele.get(id), paare.map(([nr, am]) => ({ staffel: nr, am: `${am}T10:00:00Z` })))
assert.equal(ziele.size, 6, 'jede Reihe mit offener Staffel ist ein Ziel')

assert.equal(gedeckt(900001, [1, '2026-12-01']), false, 'Meldung zu Staffel 1 deckt die neue Staffel 2 nicht')
assert.equal(gedeckt(900001, [2, '2026-12-01']), true, 'Meldung zu Staffel 2 deckt sie')

assert.deepEqual(ziele.get(900002).staffeln, [2, 3])
assert.equal(ziele.get(900002).seit, '2026-12-24', 'die späteste Fälligkeit der offenen Staffeln gilt')
assert.equal(gedeckt(900002, [2, '2026-12-01'], [3, '2026-12-01']), false, 'ältere Meldungen decken die Wiedervorlage nicht')
assert.equal(gedeckt(900002, [2, '2026-12-24'], [3, '2026-12-24']), true, 'Meldungen ab dem Fälligkeitstag decken sie')

assert.equal(ziele.get(900003).staffeln, undefined, 'unsere eigene Staffelzählung geht nicht mit')
assert.equal(gedeckt(900003, [1, '2026-11-14']), false, 'eigene Zählung: ältere Meldung deckt nicht')
assert.equal(gedeckt(900003, [1, '2026-11-15']), true, 'eigene Zählung: jede Staffel ab dem Fälligkeitstag deckt')

assert.equal(ziele.get(900004).seit, '2026-11-15', 'die Fälligkeit einer geschlossenen Staffel zählt nicht')
assert.deepEqual(ziele.get(900005).staffeln, [2])
assert.equal(ziele.get(900006).seit, undefined, 'ohne Fälligkeit kein seit')

console.log('netflix-stand-staffel-seit: ok')
