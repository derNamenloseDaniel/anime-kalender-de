/**
 * Ein zitierter Artikel (`nurArtikel` in `data/dub-confirmed.yaml`, 24.12.2026, Heidi bei RTL+) zählt weder im Seiten-Detektiv noch in den Prüflisten
 * als Messung. Je Leser derselbe Fall mit dem Artikel und als Messung. Bau, Termine und Anzeige: `pipeline/check-nur-artikel.ts`.
 * Aufruf: node tools/nur-artikel.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { addDays, todayIso } from '../shared/time.ts'
import { startNieGemessen } from './daten-detektiv/regeln-seite-ungemessen.ts'
import { primeFaelligSeit } from './prime-faellig.mjs'
import { termineOhneWeg } from './pruefliste-termin-ohne-weg.mjs'
import { ungemesseneFolgen } from './verdacht-ungemessene-folgen.mjs'
import { gemessenAm, verdachtsfaelle } from './verdacht.mjs'

const HEUTE = '2026-12-24'
const zeile = (o = {}) => ({ anilistId: 900001, platform: 'primevideo', dub: true, checkedAt: '2026-12-15', ...o })
const artikel = (o = {}) => zeile({ nurArtikel: true, ...o })
const URL = 'https://www.amazon.de/dp/B0CN3Q9DH8'
const release = (o = {}) => ({ slug: 'r', titleId: 900001, name: 'R', platform: 'primevideo', platformUrl: URL, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-15', episodeCount: 12 }, ...o })

// ---- DD-58: der Artikel misst nichts, weder als Handbeleg noch am Weg; eine Kanal-Messung derselben Zeile schon ----
const dd58 = (handbelege, dubBeleg) =>
  startNieGemessen({ heute: HEUTE, titles: [{ id: 900001, streams: [{ platform: 'primevideo', dubBeleg }] }], releases: [release()], handbelege }).treffer.length
assert.equal(dd58([artikel()], 'artikel@2026-12-15'), 1, 'Artikel: Fund')
assert.equal(dd58([zeile()], 'artikel@2026-12-15'), 0, 'Handbeleg mit Messung')
assert.equal(dd58([artikel()], 'hand@2026-12-15'), 0, 'gelesener Beleg am Weg')
assert.equal(dd58([artikel({ kanalMessung: 'ja' })], undefined), 0, 'Kanal-Messung')

// ---- Prüflisten: gestartet, nur aus dem Artikel deutsch, also zu messen ----
assert.equal(primeFaelligSeit([], [release()], HEUTE, [artikel()]).get(900001), '2026-12-15', 'Prime: Artikel')
assert.equal(primeFaelligSeit([], [release()], HEUTE, [zeile()]).size, 0, 'Prime: Messung')
const ohneWeg = (belege) => termineOhneWeg({ titel: [{ id: 900001 }], releases: [release()], belege, plattform: 'primevideo', heute: HEUTE }).length
assert.deepEqual([ohneWeg([artikel()]), ohneWeg([zeile()]), ohneWeg([zeile({ dub: false })]), ohneWeg([artikel({ available: false })])], [1, 0, 0, 0])

// ---- Verdacht: der Tag eines Artikels ist kein Messtag, eine Nachmessung derselben Zeile bleibt einer ----
assert.deepEqual([gemessenAm(artikel()), gemessenAm(zeile()), gemessenAm(artikel({ nachgemessenAm: '2026-12-20' }))], ['', '2026-12-15', '2026-12-20'])
const woche = release({ releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-01', episodeCount: 12 } })
const folgen = (...belege) => ungemesseneFolgen([woche], belege, 'primevideo', HEUTE).get(900001)?.ungemessen.am
assert.equal(folgen(zeile({ checkedAt: '2026-11-10' }), artikel()), '2026-11-10', 'laufende Serie: die Messung zählt, der spätere Artikel nicht')

// ---- Wiedervorlage und Netflix-Liste gegen eine Wegwerf-Wurzel ----
const wurzel = mkdtempSync(join(tmpdir(), 'nur-artikel-'))
try {
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  schreibe('data/erneut-melden.yaml', [{ anilistId: 900001, platform: 'primevideo', seit: '2026-12-10', grund: 'Kulisse' }])
  const offen = (belege) => (schreibe('data/dub-confirmed.yaml', belege), verdachtsfaelle(wurzel, 'primevideo').has(900001))
  assert.deepEqual([offen([artikel()]), offen([zeile()])], [true, false], 'Wiedervorlage: nur eine Messung schließt sie')

  /* Zwei belegte Staffeln und eine offene an einer Netflix-Seite: der Erzeuger nennt den Prüftag nur bei der gemessenen. */
  const NETFLIX = 'https://www.netflix.com/title/70302573'
  const titel = (id, stream) => ({ id, titleDe: `Titel ${id}`, format: 'TV', episodes: 12, jpYear: 2000 + (id % 10), jpSeason: 'SPRING', streams: [{ platform: 'netflix', url: NETFLIX, zugang: 'abo', ...stream }] })
  schreibe('public/data/titles.json', [titel(900001, { dub: true }), titel(900002, { dub: true }), titel(900003, {})])
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', [release({ titleId: 900003, platform: 'netflix', platformUrl: NETFLIX, schedule: { firstEpisodeDate: addDays(todayIso(), -3) } })]) // uhr-echt: der Erzeuger läuft als Prozess gegen die echte Uhr
  schreibe('data/dub-confirmed.yaml', [artikel({ platform: 'netflix' }), zeile({ anilistId: 900002, platform: 'netflix' })])
  for (const datei of ['data/anisearch.json', 'data/link-check.json', 'data/justwatch-audio.json', 'data/anbieter-staffeln.json']) schreibe(datei, {})
  mkdirSync(join(wurzel, 'extension'), { recursive: true })
  const r = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-liste.mjs')], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, AK_ROOT: wurzel } })
  assert.equal(r.status, 0, r.stderr)
  const roh = readFileSync(join(wurzel, 'extension/offene-netflix.js'), 'utf8')
  const liste = JSON.parse(roh.slice(roh.indexOf('{'), roh.indexOf('\n')).replace(/;$/, ''))
  assert.deepEqual(liste['70302573'].staffeln.map((s) => [s.id, s.zustand, s.am ?? null]), [[900001, 'belegt', null], [900002, 'belegt', '2026-12-15'], [900003, 'melden', null]])

  /* Veraltete Prüfungen: der echte Erzeuger liest das Feld aus dem geparsten YAML, gleich wie es geschrieben ist; der Artikel verdeckt die ältere Messung nicht. */
  const prime = (id) => ({ id, titleDe: `Titel ${id}`, streams: [{ platform: 'primevideo', url: `${URL}${id}`, dub: true }] })
  schreibe('public/data/titles.json', [900001, 900002, 900003, 900004, 900005].map(prime))
  const block = (id, tag, felder = '') => `- anilistId: ${id}\n  platform: primevideo\n  dub: true\n  checkedAt: '${tag}'\n${felder}`
  const yamlText = [
    block(900001, '2026-02-01', '  nurArtikel: true\n'),
    block(900002, '2026-02-01', '  nurArtikel: true # Anime2You\n'),
    block(900003, '2026-02-01', '  nurArtikel:   true\n').replace(/^ {2}/gm, '    ').replace('- anilistId', '-   anilistId'),
    block(900004, '2026-02-01', '  nurArtikel: false\n'),
    block(900005, '2026-01-01') + block(900005, '2026-02-01', '  nurArtikel: true # Anime2You\n'),
  ]
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yamlText.join(''))
  const w = spawnSync(process.execPath, [resolve(import.meta.dirname, '../pipeline/wiedervorlage.ts'), '--frist', '1'], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, AK_ROOT: wurzel } })
  assert.equal(w.status, 0, w.stderr)
  const faellig = JSON.parse(readFileSync(join(wurzel, 'data/wiedervorlage.json'), 'utf8')).map((f) => [f.id, f.geprueftAm])
  assert.deepEqual(faellig, [[900005, '2026-01-01'], [900004, '2026-02-01']], 'veraltet sind nur Messungen')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('nur-artikel.test: grün')
