/**
 * `extension-offene-disney.mjs` schreibt neben der Prüfliste unsere übrigen Disney+-Seiten (`offene-disney-weitere.js`); fehlt eine,
 * nennt die Erweiterung sie „kennen wir nicht“.
 * Aufruf: node tools/disney-weitere.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const entity = (n) => `https://www.disneyplus.com/browse/entity-${String(n).repeat(8)}-aaaa`
const weg = (url, dub, platform = 'disneyplus') => ({ platform, url, dub })
const wurzel = mkdtempSync(join(tmpdir(), 'disney-weitere-'))
try {
  for (const o of ['public/data', 'data', 'extension']) mkdirSync(join(wurzel, o), { recursive: true })
  const schreibe = (name, inhalt) => writeFileSync(join(wurzel, `public/data/${name}.json`), JSON.stringify(inhalt))
  schreibe('titles', [{ id: 1, titleDe: 'Serie', titleRomaji: 'Romaji', episodes: 12, streams: [weg(entity(1), true)] }])
  schreibe('cartoons', [])
  schreibe('releases', [])
  for (const d of ['link-check', 'anisearch', 'justwatch-audio']) writeFileSync(join(wurzel, `data/${d}.json`), '{}')
  writeFileSync(join(wurzel, 'data/pruefliste-regeln.json'), JSON.stringify({ erweitert: true, vertrauen: { 'film-justwatch': 'laut-justwatch' }, ausblenden: ['laut-justwatch'] }))
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), '[]')
  schreibe('animationsfilme', [
    { id: -2, titleDe: 'Encanto', titleRomaji: 'Romaji', format: 'MOVIE', jpYear: 2010, dubHinweis: { anbieter: ['Disney+'] }, streams: [weg(entity(2))] },
    { id: -3, titleEn: 'Nur englisch', titleRomaji: 'Romaji', format: 'MOVIE', jpYear: 2010, dubHinweis: { anbieter: ['Disney+'] }, streams: [weg('https://www.disneyplus.com/de-de/movies/nur-englisch/AbCdEf123456')] },
    { id: -4, titleDe: 'Andere Fassung', titleRomaji: 'Romaji', format: 'MOVIE', jpYear: 2010, dubHinweis: { anbieter: ['Disney+'] }, streams: [weg(entity(2))] },
    { id: -5, titleDe: 'Woanders', titleRomaji: 'Romaji', format: 'MOVIE', jpYear: 2010, dubHinweis: { anbieter: ['Disney+'] }, streams: [weg(entity(5), true, 'netflix'), weg('')] },
  ])
  const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-disney.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 60_000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  const lies = (datei, name) => JSON.parse(readFileSync(join(wurzel, 'extension', datei), 'utf8').replace(`globalThis.${name} = `, ''))
  assert.deepEqual(Object.keys(lies('offene-disney.js', 'AK_OFFENE_DISNEY')), ['11111111-aaaa'], 'die Prüfliste bleibt, wie sie war')
  assert.deepEqual(lies('offene-disney-weitere.js', 'AK_DISNEY_WEITERE'), { '22222222-aaaa': 'Encanto', AbCdEf123456: 'Nur englisch' }, 'beide Adressformen, keine Seite der Liste, kein fremder Anbieter')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('Übrige Disney+-Seiten: jede mit Namen, keine doppelt, nichts Fremdes.')
