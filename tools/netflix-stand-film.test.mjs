/**
 * **Der Prüfstand nennt je Netflix-Ziel, ob es ein Film ist, und der Worker reicht es durch** (28.12.2026).
 *
 * Anlass: Die Erweiterung legte Titel, die nur der Stand kennt, fest als Serie an; der Durchgang wartete bei Filmen 20 s auf eine
 * Folgenliste. Kette: Paketliste → `tools/pruefstand.mjs` (echter Lauf) → `rechneAnbieter` und `ohneZurueck` im Worker →
 * `akNetflixStandEinarbeiten` der Erweiterung. Kennungen ab 900001 sind erfunden.
 *
 * Aufruf: `node tools/netflix-stand-film.test.mjs`
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rechneAnbieter } from '../worker/src/pruefung-stand-anbieter.ts'
import { ohneZurueck } from '../worker/src/pruefung-zurueck.ts'

const staffel = (nr, film, dazu = {}) => ({ nr, id: 900000 + nr, name: `Teil ${nr}`, folgen: film ? 1 : 12, film, offen: true, zustand: 'melden', ...dazu })
const paket = {
  900001: { titel: 'Film', staffeln: [staffel(1, true)] },
  900002: { titel: 'Serie', laut: 'anbieter', staffeln: [staffel(1, false)] },
  900003: { titel: 'Serie mit Film', staffeln: [staffel(1, false, { offen: false }), staffel(2, true)] },
  900004: { titel: 'Zurückgestellter Film', staffeln: [staffel(1, true, { seit: '2026-12-01' })] },
}
const disney = { abc: { titel: 'Disney-Film', url: 'https://www.disneyplus.com/browse/entity-abc', staffeln: [staffel(1, true)] } }

function standAusPaket() {
  const wurzel = mkdtempSync(join(tmpdir(), 'netflix-stand-film-'))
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
    schreibe('extension/offene-disney.js', `globalThis.AK_OFFENE_DISNEY = ${JSON.stringify(disney)}\n`)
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

const roh = standAusPaket()
const gemeldet = { unterwegs: new Map(), seitPruefstand: new Map(), staffeln: new Map(), wartendeStaffeln: new Map() }
const zurueck = new Map([['netflix', { 900004: { grund: 'Erinnern-Knopf ohne Datum', bis: 1 } }]])
const vomWorker = (plattform) => ohneZurueck(rechneAnbieter(roh.find((a) => a.plattform === plattform), gemeldet), zurueck).ziele

const ziele = vomWorker('netflix')
const jeKennung = Object.fromEntries(ziele.map((z) => [z.url.split('/').pop(), z]))
assert.deepEqual(
  Object.fromEntries(Object.entries(jeKennung).map(([id, z]) => [id, z.film])),
  { 900001: true, 900002: false, 900003: false, 900004: true },
  'je Ziel genannt; ein Film neben einer Serie ist keine Filmseite; auch zurückgestellt',
)
assert.equal(jeKennung[900004].zurueck, true, 'Gegenprobe: der vierte Titel ist zurückgestellt')
assert.equal('film' in vomWorker('disneyplus')[0], false, 'Disney+ nennt es nicht: dort liest es niemand')

new Function(readFileSync(new URL('../extension/netflix-stand-ziele.js', import.meta.url), 'utf8'))()
const liste = {}
globalThis.akNetflixStandEinarbeiten(liste, [...ziele, { url: 'https://www.netflix.com/title/900005', titel: 'Älterer Stand' }])
assert.deepEqual(
  Object.fromEntries(Object.entries(liste).map(([id, e]) => [id, e.staffeln.map((st) => st.film)])),
  { 900001: [true], 900002: [false], 900003: [false], 900004: [true], 900005: [null] },
  'die Erweiterung übernimmt die Angabe; fehlt sie, bleibt sie offen',
)

console.log('netflix-stand-film: ok')
