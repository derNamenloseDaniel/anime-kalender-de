// Zusicherung (cr-handlaeufe.mjs): ein Handlauf ist nur überfällig, wenn ein Film, eine OVA oder ein Special noch nie gefragt wurde; Verdrahtung in check-sources.ts und laeufe-aufraeumen.mjs als Prozess.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { HANDLAEUFE, wartende, wartendeAus, wartetText } from './cr-handlaeufe.mjs'
import { LEERE_BEKANNTE_WARNUNGEN } from './test-umgebung.mjs'
import { eskalationsZeilen } from './wache-eskalation.mjs'

const weg = (id, format, dub) => ({ id, titleDe: `Titel ${id}`, format, streams: [{ platform: 'crunchyroll', url: `https://www.crunchyroll.com/x/${id}`, ...(dub === undefined ? {} : { dub }) }] })
const titel = [weg(900001, 'TV'), weg(900002, 'MOVIE'), weg(900003, 'OVA'), weg(900004, 'SPECIAL', true), weg(900005, 'ONA'), weg(900006, 'MOVIE')]
const cr = { serien: [{ url: 'https://www.crunchyroll.com/x/900006', seriesId: 'GSERIE' }] }
const ids = (name, gefragt = []) => wartende(name, titel, cr, gefragt.map((id) => ({ id }))).map((t) => t.id)

const typen = readFileSync(resolve('tools/cr-handlaeufe.d.mts'), 'utf8')
for (const name of ['wartende', 'wartendeAus', 'wartetText']) assert.match(typen, new RegExp(`export function ${name}\\(`), `Typdatei deklariert ${name}`)

assert.deepEqual(HANDLAEUFE, ['cr-einzelwerke', 'cr-filmbloecke'])
assert.deepEqual(ids('cr-einzelwerke'), [900002, 900003], 'Einzelwerke: ohne TV, ONA, beurteilte und solche mit Serienkennung')
assert.deepEqual(ids('cr-filmbloecke'), [900002, 900003, 900006], 'Filmblöcke: auch mit Serienkennung')
assert.deepEqual(ids('cr-filmbloecke', [900003]), [900002, 900006], 'schon gefragt wartet nicht')
assert.deepEqual(ids('cr-einzelwerke', [900002, 900003]), [], 'alle gefragt: nichts zu tun')
const doppelt = { ...weg(900007, 'OVA'), streams: [...weg(900007, 'OVA').streams, ...weg(900008, 'OVA').streams] }
assert.equal(wartende('cr-filmbloecke', [doppelt], cr, []).length, 1, 'zwei Wege, ein Titel')

assert.equal(wartetText('cr-filmbloecke', undefined), '')
assert.equal(wartetText('cr-filmbloecke', []), '')
assert.equal(wartetText('cr-filmbloecke', [{ id: 1, titel: 'A' }]), ' — 1 Titel wartet (A 1), Lauf nur aus Deutschland: npm run data:cr-filmbloecke')
assert.match(wartetText('cr-einzelwerke', [1, 2, 3, 4].map((id) => ({ id, titel: 'T' }))), /4 Titel warten \(T 1, T 2, T 3 …\)/)

/* Eskalation: leere Liste schweigt, unbekannt und wartend nicht. */
const JETZT = Date.parse('2026-12-21T12:00:00Z')
const stand = { 'cr-einzelwerke': { lastOk: '2026-10-01T00:00:00Z' }, 'cr-filmbloecke': { lastOk: '2026-10-01T00:00:00Z' }, andere: { lastOk: '2026-10-01T00:00:00Z' } }
const zeilen = (f) => eskalationsZeilen(stand, JETZT, undefined, undefined, f).map((z) => z.split(' ')[2])
assert.deepEqual(zeilen((n) => (n === 'cr-einzelwerke' ? [] : n === 'cr-filmbloecke' ? [{ id: 1 }] : undefined)), ['andere', 'cr-filmbloecke'])
assert.deepEqual(zeilen(undefined), ['andere', 'cr-einzelwerke', 'cr-filmbloecke'], 'ohne Auskunft gilt die Frist allein')

const wurzel = mkdtempSync(join(tmpdir(), 'cr-handlaeufe-'))
const DATEN = ['da', 'ta'].join('')
const schreibe = (pfad, inhalt) => writeFileSync(join(wurzel, ...pfad), JSON.stringify(inhalt))
try {
  mkdirSync(join(wurzel, DATEN), { recursive: true })
  mkdirSync(join(wurzel, 'public', DATEN), { recursive: true })
  const GESUND = ['source', 'health.json'].join('-')
  schreibe([DATEN, GESUND], { 'cr-einzelwerke': { lastOk: '2020-01-01T00:00:00Z', lastCount: 1 }, 'cr-filmbloecke': { lastOk: '2020-01-01T00:00:00Z', lastCount: 1 } })
  const melde = () => {
    const lauf = spawnSync(process.execPath, ['--import', 'tsx', resolve('pipeline/check-sources.ts'), '--nur-melden'], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    assert.equal(lauf.status, 0, `${lauf.stdout}${lauf.stderr}`)
    const meldungen = readFileSync(join(wurzel, DATEN, ['meldungen', 'an', 'claude.jsonl'].join('-')), 'utf8').trim().split('\n')
    return { aus: `${lauf.stdout}${lauf.stderr}`, meldung: meldungen.at(-1) }
  }
  assert.equal(wartendeAus('cr-einzelwerke', wurzel), undefined, 'Dateien fehlen: keine Auskunft')
  assert.equal(wartendeAus('toggo', wurzel), undefined, 'andere Quelle: keine Auskunft')
  assert.match(melde().meldung, /cr-einzelwerke seit \d+ Tagen, cr-filmbloecke seit \d+ Tagen/, 'ohne Auskunft melden beide')

  schreibe(['public', DATEN, 'titles.json'], [weg(900001, 'TV'), weg(900006, 'MOVIE')])
  schreibe([DATEN, ['crunchyroll', 'dub.json'].join('-')], cr)
  schreibe([DATEN, ['cr', 'einzelwerke.json'].join('-')], [])
  schreibe([DATEN, ['cr', 'filmbloecke.json'].join('-')], [])
  const { aus, meldung } = melde()
  assert.match(aus, /cr-einzelwerke: ok, seit .* kein Lauf, kein Titel wartet darauf/)
  assert.doesNotMatch(meldung, /cr-einzelwerke/, 'nichts offen: keine Meldung')
  assert.match(meldung, /cr-filmbloecke seit \d+ Tagen — 1 Titel wartet \(Titel 900006 900006\)/, 'die Meldung nennt den Titel')

  /* Der echte Aufrufer liest dieselbe Wurzel. */
  const stub = 'data:text/javascript,import cp from "node:child_process";import{syncBuiltinESMExports}from "node:module";cp.execFileSync=()=>{throw new Error("gh?")};syncBuiltinESMExports();globalThis.fetch=async()=>new Response("{}",{status:500})'
  const auf = spawnSync(process.execPath, ['--import', stub, resolve('tools/laeufe-aufraeumen.mjs'), '--trocken', '--gesundheit', join(wurzel, DATEN, GESUND), '--wurzel', wurzel, '--schreiblast-speicher', join(wurzel, 'last')], { encoding: 'utf8', env: { ...process.env, LAUF_TOKEN: '', BEKANNTE_WARNUNGEN_DATEI: LEERE_BEKANNTE_WARNUNGEN }, timeout: 60_000, windowsHide: true })
  assert.match(auf.stdout, /^ALARM Quelle cr-filmbloecke seit /m, auf.stderr)
  assert.doesNotMatch(auf.stdout, /ALARM Quelle cr-einzelwerke/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('cr-handlaeufe: ok')
