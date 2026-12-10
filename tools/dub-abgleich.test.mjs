/**
 * Test für tools/dub-abgleich.mjs (Gegenprobe des Datensatzes gegen die aniSearch-Dub-Liste). Das Werkzeug ist ein Skript ohne Funktionen und holt
 * die veröffentlichten Listen per `fetch`. Der Test kopiert es in eine Wegwerf-Wurzel (`tools/` + Dub-Liste als Fixture), ersetzt `fetch` über
 * `--import` durch eine Attrappe (Fixture-Listen, zählt die Abrufe) und liest die Ausgabe: Zählung je Kennzeichen, Gruppe A (Hauptbestand ohne
 * Deutsch-Nennung und ohne eigenen Beleg), Gruppe B (hinter dem Toggle mit `d` oder `c`), Namenswahl, Grenze von 40 in B, beide Listenformen
 * (Feld `titles` oder blanke Liste). Kein Netz, keine Uhr.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'dub-abgleich.mjs')

const ATTRAPPE = `
const listen = JSON.parse(process.env.AK_ATTRAPPE_LISTEN)
globalThis.fetch = async (url) => {
  const adresse = new URL(String(url))
  const name = adresse.pathname.split('/').pop()
  if (adresse.hostname !== 'anime-kalender.de' || !(name in listen)) return { json: async () => { throw new Error('unerwarteter Abruf ' + url) } }
  return { json: async () => listen[name] }
}
`

/** Fährt das Werkzeug mit Fixture-Dub-Liste `dubs` und Fixture-Listen `listen` (Dateiname → Inhalt). */
function fahre(dubs, listen) {
  const wurzel = mkdtempSync(join(tmpdir(), 'dub-abgleich-'))
  try {
    mkdirSync(join(wurzel, 'tools'))
    mkdirSync(join(wurzel, 'da' + 'ta'))
    copyFileSync(werkzeug, join(wurzel, 'tools', 'dub-abgleich.mjs'))
    writeFileSync(join(wurzel, 'da' + 'ta', 'anisearch-dubs.json'), JSON.stringify(dubs))
    writeFileSync(join(wurzel, 'attrappe.mjs'), ATTRAPPE)
    const r = spawnSync(process.execPath, ['--import', join(wurzel, 'attrappe.mjs'), join(wurzel, 'tools', 'dub-abgleich.mjs')], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60000,
      windowsHide: true,
      env: { ...process.env, AK_ATTRAPPE_LISTEN: JSON.stringify(listen) },
    })
    return { code: r.status, fehler: r.stderr, zeilen: r.stdout.split('\n') }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const dubs = { 1: '-', 2: 'd', 3: '-', 4: 'c', 5: 'p', 6: '-', 7: 'd', 8: '-', 9: '-' }
const haupt = [
  { id: 1, titleEn: 'Alpha', titleRomaji: 'Arufa' }, // aniSearch '-', kein Beleg → A (englischer Name)
  { id: 2, titleRomaji: 'Beta' }, // 'd' → nicht A
  { id: 3, titleEn: 'Gamma', streams: [{ dub: false }, { dub: true }] }, // '-', aber Stream mit Synchro → Beleg
  { id: 6, titleRomaji: 'Delta', deErstausgabe: { synchro: true } }, // '-', Erstausgabe mit Synchro → Beleg
  { id: 8, titleRomaji: 'Epsilon', hasVoices: true }, // '-', hasVoices → Beleg
  { id: 9, titleRomaji: 'Zeta', streams: [{ dub: false }, {}] }, // '-', Stream ohne Synchro → A (romaji)
  { id: 10, titleEn: 'Eta' }, // unbekannte Kennung '?' → nicht A
]
const hinter = [
  { id: 4, titleEn: 'Theta' }, // 'c' → B
  { id: 5, titleEn: 'Iota' }, // 'p' → nicht B
  { id: 7, titleRomaji: 'Kappa' }, // 'd' → B (romaji)
  { id: 11, titleEn: 'Lambda' }, // unbekannt → nicht B
]

// 1. Bestand als Objekt mit `titles` (Hauptbestand) und als blanke Liste (hinter dem Toggle).
{
  const r = fahre(dubs, { 'titles.json': { titles: haupt }, 'ohne-synchro.json': hinter })
  assert.equal(r.code, 0, r.fehler)
  assert.equal(r.zeilen[0], "Hauptbestand nach Kennzeichen: { '-': 5, d: 1, '?': 1 }")
  assert.equal(r.zeilen[1], "Hinter dem Toggle nach Kennzeichen: { c: 1, p: 1, d: 1, '?': 1 }")
  assert.equal(r.zeilen[2], 'A) 2: Alpha | Zeta')
  assert.equal(r.zeilen[3], 'B) 2: Theta [c] | Kappa [d]')
}

// 2. Bestand als blanke Liste und als Objekt vertauscht: beide Formen gehen je Datei.
{
  const r = fahre(dubs, { 'titles.json': haupt, 'ohne-synchro.json': { titles: hinter } })
  assert.equal(r.zeilen[2], 'A) 2: Alpha | Zeta')
  assert.equal(r.zeilen[3], 'B) 2: Theta [c] | Kappa [d]')
}

// 3. Nichts auffällig: leere Gruppen, die Zeile nennt 0.
{
  const r = fahre({ 1: 'd', 2: 'p' }, { 'titles.json': [{ id: 1, titleEn: 'A' }], 'ohne-synchro.json': [{ id: 2, titleEn: 'B' }] })
  assert.equal(r.zeilen[2], 'A) 0: ')
  assert.equal(r.zeilen[3], 'B) 0: ')
}

// 4. Gruppe B zeigt höchstens 40 Namen, zählt aber alle.
{
  const viele = Array.from({ length: 45 }, (_, i) => ({ id: 100 + i, titleEn: `T${i + 1}` }))
  const dub45 = Object.fromEntries(viele.map((t) => [t.id, 'd']))
  const r = fahre(dub45, { 'titles.json': [], 'ohne-synchro.json': viele })
  assert.match(r.zeilen[3], /^B\) 45: T1 \[d\] \| T2 \[d\]/)
  assert.match(r.zeilen[3], / \| T40 \[d\]$/, 'der 40. Name ist der letzte')
  assert.doesNotMatch(r.zeilen[3], /T41/)
}

// 5. Fehlt die Dub-Liste, bricht das Werkzeug ab (kein stilles „alles in Ordnung“).
{
  const wurzel = mkdtempSync(join(tmpdir(), 'dub-abgleich-leer-'))
  try {
    mkdirSync(join(wurzel, 'tools'))
    copyFileSync(werkzeug, join(wurzel, 'tools', 'dub-abgleich.mjs'))
    const r = spawnSync(process.execPath, [join(wurzel, 'tools', 'dub-abgleich.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /anisearch-dubs\.json/)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('dub-abgleich.test: Zählung, Gruppe A, Gruppe B, Namen, Listenformen, Grenze 40')
