/**
 * Eine gesperrte Prime-Staffelseite (`staffelseiteGesperrt`, 27.12.2026, Naruto Shippuden) steht nicht mehr auf der Prüfliste der
 * Erweiterung, die übrigen Seiten der Serie schon. Echter Erzeuger (`extension-offene-amazon.mjs`) in einem Wegwerf-Ordner (`AK_ROOT`).
 * Aufruf: node tools/staffelseite-pruefliste.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const seite = (asin) => `https://www.amazon.de/gp/video/detail/${asin}`
const SPERRE = `- anilistId: 900401\n  title: "Listenprobe"\n  platform: primevideo\n  url: ${seite('B0LISTE002')}\n  staffelseiteGesperrt: true\n  staffel: 2\n  checkedAt: '2026-12-27'\n`

/** Welche der drei Seiten nennt die erzeugte Liste? */
function gelistet(belege) {
  const wurzel = mkdtempSync(join(tmpdir(), 'staffelseite-liste-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  try {
    const streams = ['B0LISTE001', 'B0LISTE002', 'B0LISTE003'].map((asin) => ({ platform: 'primevideo', url: seite(asin) }))
    schreibe('public/data/titles.json', [{ id: 900401, titleDe: 'Listenprobe', format: 'TV', episodes: 60, jpYear: 2015, streams }])
    for (const datei of ['cartoons', 'releases']) schreibe(`public/data/${datei}.json`, [])
    schreibe('data/suchadressen-offen.json', [])
    for (const datei of ['anbieter-staffeln', 'kanal-widerspruch', 'link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${datei}.json`, {})
    schreibe('data/pruefliste-regeln.json', { erweitert: true })
    schreibe('data/dub-confirmed.yaml', belege)
    mkdirSync(join(wurzel, 'extension'), { recursive: true })
    const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-amazon.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
    assert.equal(lauf.status, 0, lauf.stderr)
    const text = readFileSync(join(wurzel, 'extension/offene-amazon.js'), 'utf8')
    return [1, 2, 3].filter((n) => text.includes(`B0LISTE00${n}`))
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

assert.deepEqual(gelistet('[]\n'), [1, 2, 3], 'ohne Beleg sind alle drei Seiten zu prüfen')
assert.deepEqual(gelistet(SPERRE), [1, 3], 'die gesperrte Staffelseite fällt von der Liste, die übrigen bleiben')
console.log('Prüfliste: gesperrte Staffelseite erledigt, übrige Seiten der Serie weiter offen.')
