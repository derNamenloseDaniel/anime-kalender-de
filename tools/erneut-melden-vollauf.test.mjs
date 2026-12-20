/**
 * Vollauf Rohdaten (`erneut-melden-vollauf.mjs`): Zählung je Anbieter, Trockenlauf schreibt nichts.
 * Das echte Skript läuft in einem Wegwerf-Ordner (Stub für `verdacht.mjs`, Titel aus einer Kulisse unter `os.tmpdir()`).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MIT_PRUEFLISTE, VOLLAUF_GRUND, vollaufAnbieter, vollaufBericht, vollaufZiele } from './erneut-melden-vollauf.mjs'

const tools = import.meta.dirname

/* Einheit */
assert.equal(vollaufAnbieter(['--grund', 'x']), null, 'ohne Option kein Vollauf')
assert.deepEqual(vollaufAnbieter(['--vollauf']), MIT_PRUEFLISTE, 'ohne Angabe: alle Anbieter mit Prüfliste')
assert.deepEqual(vollaufAnbieter(['--vollauf=netflix,netflix,disneyplus']), ['netflix', 'disneyplus'], 'Anbieter einmalig')
assert.throws(() => vollaufAnbieter(['--vollauf=adn']), /keine Prüfliste/, 'Gegenprobe: ADN hat keine Prüfliste')
assert.throws(() => vollaufAnbieter(['--vollauf=']), /leer/, 'Gegenprobe: leere Angabe')

const titel = [
  { id: 3, streams: [{ platform: 'netflix' }, { platform: 'netflix' }, { platform: 'primevideo' }] },
  { id: -2, streams: [{ platform: 'netflix' }, { platform: 'adn' }] },
  { id: 1, streams: [{ platform: 'crunchyroll' }] },
  { id: 4 },
]
const r = vollaufZiele(titel, MIT_PRUEFLISTE)
assert.deepEqual(r.jeAnbieter, { netflix: 2, primevideo: 1, disneyplus: 0 }, 'ein Titel mit zwei Netflix-Verweisen zählt einmal')
assert.deepEqual(r.ziele.map((z) => `${z.id}:${z.plattform}`), ['-2:netflix', '3:netflix', '3:primevideo'], 'sortiert nach Kennung')
assert.deepEqual(r.ohnePruefliste, { adn: 1, crunchyroll: 1 }, 'ADN und Crunchyroll nur zur Einordnung')
assert.equal(vollaufZiele(titel, ['disneyplus']).ziele.length, 0, 'Gegenprobe: kein Verweis, kein Eintrag')
assert.match(vollaufBericht(r).join('\n'), /netflix: 2 Titel[\s\S]*zusammen: 3 Einträge[\s\S]*adn 1, crunchyroll 1/)
assert.equal(VOLLAUF_GRUND, 'Vollauf Rohdaten')

/* Prozess: Trockenlauf ändert nichts, auch nicht mit Option --grund */
const wurzel = mkdtempSync(join(tmpdir(), 'vollauf-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  for (const d of ['erneut-melden.mjs', 'erneut-melden-worktree.mjs', 'erneut-melden-vollauf.mjs']) copyFileSync(join(tools, d), join(wurzel, 'tools', d))
  writeFileSync(join(wurzel, 'tools', 'verdacht.mjs'), 'export const verdachtsfaelle = () => []\n')
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify([{ id: 1, streams: [{ platform: 'netflix' }] }, { id: 2, streams: [{ platform: 'disneyplus' }, { platform: 'netflix' }] }]))
  writeFileSync(join(wurzel, 'public/data/cartoons.json'), JSON.stringify([{ id: -5, streams: [{ platform: 'primevideo' }] }]))
  writeFileSync(join(wurzel, 'data/erneut-melden.yaml'), '[]\n')
  symlinkSync(join(tools, '..', 'node_modules'), join(wurzel, 'node_modules'), 'junction')
  const lauf = spawnSync(process.execPath, [join(wurzel, 'tools', 'erneut-melden.mjs'), '--vollauf', '--grund', 'egal'], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  assert.match(lauf.stdout, /netflix: 2 Titel/)
  assert.match(lauf.stdout, /primevideo: 1 Titel/)
  assert.match(lauf.stdout, /disneyplus: 1 Titel/)
  assert.match(lauf.stdout, /zusammen: 4 Einträge/)
  assert.equal(readFileSync(join(wurzel, 'data/erneut-melden.yaml'), 'utf8'), '[]\n', 'Trockenlauf schreibt keine Wiedervorlage')
  const falsch = spawnSync(process.execPath, [join(wurzel, 'tools', 'erneut-melden.mjs'), '--vollauf=adn'], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.notEqual(falsch.status, 0, 'Gegenprobe: unbekannter Anbieter bricht ab')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('Vollauf Rohdaten: alle Zusicherungen halten.')
