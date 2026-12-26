/**
 * Verdrahtung: `schreibeFolgenDateien` führt doppelte aniSearch-Nummern zusammen (Kulisse über `AK_ROOT`, echter Aufrufer).
 * Zeilen wörtlich nach aniSearch 17808 (Sieben Schatten, Folge 1 zweimal) und 17327 (Folge 13 als Teil 1 und 2: bleibt).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzelRepo = join(import.meta.dirname, '..')
const tsx = createRequire(join(wurzelRepo, 'package.json')).resolve('tsx/cli')
const wurzel = mkdtempSync(join(tmpdir(), 'folgen-nummern-bau-'))
try {
  for (const d of ['data', 'data/cache', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
  const folgen = [
    { nr: 1, datum: '2020-01-01', minuten: 2, ja: 'Operation 1: Shichi Kage' },
    { nr: 1, minuten: 2, de: 'Operation 1: Schattenwahrheiten!' },
    { nr: 2, datum: '2020-01-08', minuten: 2, de: 'Operation 2: Schattenwahrheiten!' },
    { nr: 3, datum: '2020-01-15', minuten: 15, de: 'Teil 1' },
    { nr: 3, datum: '2020-03-15', minuten: 9, de: 'Teil 2' },
  ]
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify({ 777: { folgen } }))
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify({ 900001: { anisearchId: 777 } }))
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n')
  const r = spawnSync(process.execPath, [tsx, join(wurzelRepo, 'pipeline/lib/kulisse-folgen-nummern.ts')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
  assert.equal(r.status, 0, r.stderr.slice(-400))
  const zeilen = JSON.parse(r.stdout.trim().split('\n').pop()!) as [number, string][]
  assert.deepEqual(zeilen.map(([nr]) => nr), [1, 2, 3, 3], 'Folge 1 einmal, die echte Doppelung bleibt')
  assert.equal(zeilen[0]![1], 'Operation 1: Schattenwahrheiten!')
  assert.match(r.stdout, /1 doppelte Nummern aus aniSearch zusammengeführt/)

  /* `KEINE_FOLGE` über den echten Aufrufer (N-220): dieselben Zeilen unter 188055 (leere Zeile 3 fällt) und unter 900001 (bleibt); 131586: nur die Zusammenfassung vom 05.03.2022 fällt. */
  const tayo = [{ nr: 1, minuten: 11, de: 'A' }, { nr: 2, minuten: 11, de: 'B' }, { nr: 26 }, { nr: 27, minuten: 11, de: 'C' }]
  const sechsundachtzig = [
    { nr: 9, datum: '2021-12-19', minuten: 24, de: 'Gemeinsam bis zum Tod' },
    { nr: 10, datum: '2021-12-26', minuten: 24, de: 'Alles, was übrig ist' },
    { nr: 10, datum: '2022-03-05', minuten: 24, de: 'Ich will wenigstens ein Mensch sein' },
    { nr: 11, datum: '2022-03-12', minuten: 24, de: 'Shin' },
  ]
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify({ 778: { folgen: tayo }, 779: { folgen: sechsundachtzig }, 780: { folgen: tayo } }))
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify({ 188055: { anisearchId: 778 }, 900001: { anisearchId: 780 }, 131586: { anisearchId: 779 } }))
  const nummern = (id: number, felder: object = {}): number[] => {
    const k = spawnSync(process.execPath, [tsx, join(wurzelRepo, 'pipeline/lib/kulisse-folgen-nummern.ts')], { env: { ...process.env, AK_ROOT: wurzel, TITEL_ID: String(id), TITEL: JSON.stringify(felder) }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
    assert.equal(k.status, 0, k.stderr.slice(-400))
    return (JSON.parse(k.stdout.trim().split('\n').pop()!) as [number, string][]).map(([nr]) => nr)
  }
  assert.deepEqual(nummern(188055), [1, 2, 27], 'die leere Zeile 26 fällt bei 188055')
  assert.deepEqual(nummern(900001), [1, 2, 26, 27], 'derselbe Eintrag unter einem anderen Titel bleibt')
  assert.deepEqual(nummern(131586), [9, 10, 11], 'die Zusammenfassung (zweite Nummer 10) fällt bei 131586')

  /* Geschätzte Überzahl über den echten Aufrufer: 900002 (aniSearch schätzt 12, unser Titel hat 10), 900003 (dieselbe Liste, feste Zahl). */
  const leer = Array.from({ length: 12 }, (_, i) => ({ nr: i + 1 }))
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify({ 781: { folgen: leer }, 782: { folgen: leer } }))
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify({ 900002: { anisearchId: 781, info: { episodes: 12, episodesEstimated: true } }, 900003: { anisearchId: 782, info: { episodes: 12 } } }))
  const weg = (bis: number, dub: boolean) => ({ streams: [{ platform: 'crunchyroll', url: 'u', dub: true, dubRanges: [{ from: 1, to: 6, dub: true }, { from: 7, to: bis, dub }] }] })
  assert.equal(nummern(900002, { episodes: 10 }).at(-1), 10, 'leere Zeilen 11 und 12 fallen')
  assert.equal(nummern(900003, { episodes: 10 }).at(-1), 12, 'feste aniSearch-Zahl: die Liste bleibt')
  assert.equal(nummern(900002, { episodes: 10, ...weg(11, true) }).at(-1), 11, 'deutsch belegte Folge 11 bleibt')
  assert.equal(nummern(900002, { episodes: 10, ...weg(11, false) }).at(-1), 10, 'ein Bereich ohne Deutsch hält keine Zeile')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('check-folgen-nummern-bau: ok (Bau führt doppelte Nummer zusammen, Teil 1/2 bleibt, Logzeile zählt, KEINE_FOLGE fällt nur beim vermerkten Titel)')
