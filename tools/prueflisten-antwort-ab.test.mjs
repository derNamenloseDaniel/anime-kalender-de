/**
 * Kulissentest: Die drei echten Erzeuger der Prüflisten laufen in einem Wegwerf-Ordner (`AK_ROOT`). Jede Wiedervorlage trägt
 * `antwortAb`, den Tag, ab dem eine Meldung sie beantwortet. Ohne das Feld sieht `tools/briefkasten-wache.mjs` nicht,
 * dass ein Titel trotz Meldung auf der Liste steht. Je Anbieter ein Titel mit und einer ohne Wiedervorlage.
 * Aufruf: node tools/prueflisten-antwort-ab.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { PRUEFLISTEN, erneutVorgelegte } from './briefkasten-wache-logik.mjs'

const SEIT = '2026-12-20'
const seite = {
  netflix: (nr) => `https://www.netflix.com/title/8100000${nr}`,
  disneyplus: (nr) => `https://www.disneyplus.com/de-de/series/probe/AbCdEf12345${nr}`,
  primevideo: (nr) => `https://www.amazon.de/gp/video/detail/B0PROBE00${nr}`,
}
const titel = (id, streams) => ({ id, titleDe: `Titel ${id}`, format: 'TV', episodes: 12, jpYear: 2015, jpSeason: 'SPRING', streams })
const TITEL = Object.entries(seite).flatMap(([platform, url], i) => [
  titel(10 * (i + 1) + 1, [{ platform, url: url(1), dub: true }]),
  titel(10 * (i + 1) + 2, [{ platform, url: url(2) }]),
])
/* Netflix hat zwei Wege: mit Staffelzahlen des Anbieters (Titel 91) und ohne (Titel 11). */
TITEL.push(titel(91, [{ platform: 'netflix', url: seite.netflix(9), dub: true }]))
const erbeten = [...Object.keys(seite), 'netflix'].map((platform, i) => `- { anilistId: ${i === 3 ? 91 : 10 * (i + 1) + 1}, platform: ${platform}, seit: '${SEIT}', grund: Probe }\n`)

const wurzel = mkdtempSync(join(tmpdir(), 'antwort-ab-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
try {
  schreibe('public/data/titles.json', TITEL)
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', [])
  schreibe('data/anbieter-staffeln.json', { 81000009: { staffeln: [{ seq: 1, name: 'S1', folgen: 12 }] } })
  schreibe('data/anbieter-vorschlaege.json', [])
  schreibe('data/kanal-widerspruch.json', { faelle: [] })
  for (const d of ['link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${d}.json`, {})
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/dub-confirmed.yaml', '[]\n')
  schreibe('data/erneut-melden.yaml', erbeten.join(''))
  schreibe('extension/leer', '')

  const erzeuger = ['extension-offene-liste.mjs', 'extension-offene-disney.mjs', 'extension-offene-amazon.mjs']
  for (const skript of erzeuger) {
    const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, skript)], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
    assert.equal(lauf.status, 0, `${skript}: ${lauf.stderr}`)
  }
  assert.equal(PRUEFLISTEN.length, 3)
  for (const { datei, adresse } of PRUEFLISTEN) {
    const liste = JSON.parse(readFileSync(join(wurzel, datei), 'utf8').replace(/^[^{]*=\s*/, ''))
    const eintraege = Object.values(liste)
    const mit = eintraege.filter((e) => e.antwortAb)
    const erwartet = datei.includes('netflix') ? ['Titel 11', 'Titel 91'] : [datei.includes('disney') ? 'Titel 21' : 'Titel 31']
    assert.deepEqual(mit.map((e) => e.titel).sort(), erwartet, `${datei}: genau die Wiedervorlagen tragen antwortAb (${JSON.stringify(eintraege).slice(0, 600)})`)
    for (const e of mit) assert.equal(e.antwortAb, SEIT, `${datei}: antwortAb ist der Tag der Wiedervorlage`)
    /* Nur mit Hinweis liest die Wache den Eintrag (`erneutVorgelegte`). */
    assert.equal(erneutVorgelegte(readFileSync(join(wurzel, datei), 'utf8'), adresse).length, erwartet.length, `${datei}: die Wache sieht sie`)
    assert.ok(eintraege.length > mit.length, `${datei}: der Titel ohne Wiedervorlage steht auch auf der Liste`)
  }
  console.log('prueflisten-antwort-ab: ok')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
