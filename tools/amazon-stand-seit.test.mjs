/**
 * **Eine fällige Amazon-Seite bleibt im Stand, bis sie nach dem Antworttag gemeldet ist** (24.12.2026, Issue 8065).
 *
 * Anlass: `?stand=1` nannte 6 offene Amazon-Seiten, der Prüfstand 22. Die Prime-Liste führt den Antworttag als `antwortAb` oder `faellig`,
 * `tools/pruefstand.mjs` las nur `seit`. Ohne ihn deckte jede wartende Meldung das Ziel, gleich wie alt (`pruefung-stand-anbieter.ts`).
 *
 * Kette: Paketliste → `tools/pruefstand.mjs` (echter Lauf) → `rechneAnbieter` im Worker. Kennungen sind erfunden.
 *
 * Aufruf: `node tools/amazon-stand-seit.test.mjs`
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rechneAnbieter } from '../worker/src/pruefung-stand-anbieter.ts'

const seite = (k) => `https://www.amazon.de/gp/video/detail/B0TEST000${k}`
const eintrag = (k, dazu) => ({ titel: `Titel ${k}`, url: seite(k), erneut: 'Wiedervorlage', eintraege: [{ id: k, name: `Titel ${k}`, folgen: 12, offen: true }], ...dazu })
const amazon = {
  B0TEST0001: eintrag(1, { antwortAb: '2026-12-11' }),
  B0TEST0002: eintrag(2, { faellig: '2026-12-15' }),
  B0TEST0003: eintrag(3, { seit: '2026-11-01' }),
  /* Verdacht und fälliger Termin zugleich: der Antworttag gilt, nicht der Termin. */
  B0TEST0004: eintrag(4, { antwortAb: '2026-12-20', faellig: '2026-12-15' }),
  B0TEST0005: eintrag(5, {}),
}
const entity = '0a1b2c3d-0000-4000-8000-000000000001'
const disney = { [entity]: { titel: 'Disney', url: `https://www.disneyplus.com/browse/entity-${entity}`, antwortAb: '2026-12-11', staffeln: [{ nr: 1, offen: true }] } }

function standAusPaket() {
  const wurzel = mkdtempSync(join(tmpdir(), 'amazon-stand-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  try {
    for (const p of ['titles', 'cartoons', 'releases']) schreibe(`public/data/${p}.json`, [])
    for (const p of ['anbieter-staffeln', 'link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${p}.json`, {})
    schreibe('data/pruefliste-regeln.json', { erweitert: true })
    schreibe('data/dub-confirmed.yaml', '[]\n')
    schreibe('extension/offene-amazon.js', `globalThis.AK_OFFENE_AMAZON = ${JSON.stringify(amazon)}\n`)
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

const anbieter = standAusPaket()
const prime = anbieter.find((a) => a.plattform === 'primevideo')
const seit = Object.fromEntries(prime.ziele.map((z) => [z.url, z.seit]))
assert.deepEqual(
  [1, 2, 3, 4, 5].map((k) => seit[seite(k)]),
  ['2026-12-11', '2026-12-15', '2026-11-01', '2026-12-20', undefined],
)

/** Die offenen Seiten, wenn zu jeder eine Meldung vom Tag `am` auf die Übernahme wartet. */
const offen = (am) => {
  const urls = new Set(prime.ziele.map((z) => z.url))
  const worker = rechneAnbieter(prime, {
    unterwegs: new Map([['primevideo', urls]]),
    seitPruefstand: new Map(),
    staffeln: new Map(),
    wartendeStaffeln: new Map(),
    wartendeZeiten: new Map([...urls].map((u) => [u, `${am}T10:00:00Z`])),
  })
  return worker.ziele.map((z) => Number(z.url.slice(-1))).sort()
}
assert.deepEqual(offen('2026-10-01'), [1, 2, 3, 4], 'alte Meldungen verdecken keine Wiedervorlage')
assert.deepEqual(offen('2026-12-11'), [2, 4], 'ab dem Antworttag ist die Seite beantwortet')
assert.deepEqual(offen('2026-12-15'), [4], 'auch ein fälliger Termin ist ab seinem Tag beantwortet')
assert.deepEqual(offen('2026-12-20'), [], 'Meldungen ab dem letzten Antworttag decken alle')

assert.equal(anbieter.find((a) => a.plattform === 'disneyplus').ziele[0].seit, undefined, 'Disney+ bleibt, wie es war')

console.log('amazon-stand-seit: ok')
