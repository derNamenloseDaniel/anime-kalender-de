/**
 * Test für tools/disney-kasten-bild.mjs (Messung des Disney+-Kastens im echten Browser). Das Werkzeug liest relativ zum Arbeitsordner
 * `extension/melder.css`, `kontext.js`, `box.js`, `disney.js` und schreibt `docs/disney-kasten.png`. Der Test fährt es als Kindprozess in einer
 * Wegwerf-Wurzel mit einem kleinen Fixture-Gerüst (fünf Zeilen, Klasse `.ak-icon` zum Ausklappen) — nicht gegen die echte Erweiterung.
 * Fälle: Grundfall grün (Exit 0, Bild geschrieben, Ausgabe nennt die Maße); je ein Fall pro Prüfung des Werkzeugs, in dem nur sie entscheidet
 * (Klasse fehlt im Melder, Knopf läuft über den Kasten, Prüf-Knopf schwebt, Übersichts-Knopf schwebt, leerer Kasten bleibt sichtbar, vier statt
 * fünf Zeilen); dazu `TEXT` aus der Umgebung als Befund im Knopf.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

if (!browserDa('disney-kasten-bild.test', chromium)) process.exit(process.exitCode ?? 0)

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'disney-kasten-bild.mjs')

const CSS_GUT = `
.ak-box { display: block; width: 300px; box-sizing: border-box; }
.ak-box:not(:has(.ak-melder, .ak-uebersicht, .ak-z-titel-text)) { display: none; }
.ak-melder { position: static; max-width: 100%; white-space: normal; }
.ak-uebersicht { position: static; }
.ak-icon { display: block; }
`
const KONTEXT = 'globalThis.akKontextAttrappe = true\n'
const BOX = (zeilen) => `
if (!globalThis.akKontextAttrappe) throw new Error('kontext.js muss vor box.js geladen sein')
window.akBox = (klasse) => {
  const kasten = document.createElement('div')
  kasten.className = 'ak-box ' + klasse
  kasten.style.display = 'none'
  for (const z of ${JSON.stringify(zeilen)}) {
    const el = document.createElement('div')
    el.className = z
    kasten.appendChild(el)
  }
  kasten.querySelector('.ak-such-fuss').appendChild(Object.assign(document.createElement('div'), { className: 'ak-such-fuss-mitte' }))
  document.body.appendChild(kasten)
  const icon = document.createElement('button')
  icon.className = 'ak-icon'
  icon.textContent = 'AK'
  icon.onclick = () => (kasten.style.display = '')
  document.body.appendChild(icon)
  return kasten
}
window.akDebugLeiste = () => {}
window.akBerichtSchalter = () => document.createElement('span')
`
const ZEILEN = ['ak-z-titel', 'ak-z-inhalt', 'ak-z-melden', 'ak-such-fuss', 'ak-z-debug']
const MELDER = "// Fixture: nennt die Klassen, die das Werkzeug erwartet\nconst k = ['ak-disney-kasten', 'ak-melder', 'ak-uebersicht ak-uebersicht-innen', 'ak-such-fuss-mitte']\n"

/** Fährt das Werkzeug in einer frischen Wurzel; `abweichung` überschreibt Fixture-Dateien, `env` ergänzt die Umgebung. */
function fahre(abweichung = {}, env = {}) {
  const wurzel = mkdtempSync(join(tmpdir(), 'disney-kasten-bild-'))
  try {
    mkdirSync(join(wurzel, 'extension'))
    mkdirSync(join(wurzel, 'docs'))
    const dateien = { 'melder.css': CSS_GUT, 'kontext.js': KONTEXT, 'box.js': BOX(ZEILEN), 'disney.js': MELDER, ...abweichung }
    for (const [name, inhalt] of Object.entries(dateien)) writeFileSync(join(wurzel, 'extension', name), inhalt)
    const r = spawnSync(process.execPath, [werkzeug], { cwd: wurzel, encoding: 'utf8', timeout: 120000, windowsHide: true, env: { ...process.env, ...env } })
    return { code: r.status, aus: `${r.stdout}${r.stderr}`, bild: existsSync(join(wurzel, 'docs', 'disney-kasten.png')) }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

// 1. Grundfall.
const gut = fahre()
assert.equal(gut.code, 0, gut.aus)
assert.equal(gut.bild, true, 'das Bild docs/disney-kasten.png wird geschrieben')
assert.match(gut.aus, /Kasten 300 px, 5 Zeilen, Knopf und Übersicht liegen im Fluss/)
assert.match(gut.aus, /ok {2}der Kasten trägt, und ein leerer verschwindet/)

// 2. Der Melder kennt eine erwartete Klasse nicht mehr: Abbruch vor dem Browser, ohne Bild.
const ohneKlasse = fahre({ 'disney.js': MELDER.replace('ak-such-fuss-mitte', 'ak-anders') })
assert.equal(ohneKlasse.code, 1)
assert.match(ohneKlasse.aus, /disney\.js kennt diese Klassen nicht mehr: ak-such-fuss-mitte$/m)
assert.equal(ohneKlasse.bild, false)
const ohneUebersicht = fahre({ 'disney.js': MELDER.replace('ak-uebersicht ak-uebersicht-innen', 'x3') })
assert.match(ohneUebersicht.aus, /kennt diese Klassen nicht mehr: ak-uebersicht ak-uebersicht-innen$/m)
const ohneZwei = fahre({ 'disney.js': MELDER.replace('ak-disney-kasten', 'x1').replace('ak-melder', 'x2') })
assert.match(ohneZwei.aus, /kennt diese Klassen nicht mehr: ak-disney-kasten, ak-melder$/m, 'die Fehlmeldung nennt alle fehlenden Klassen, in der Reihenfolge der Erwartung')

// 3. Der Prüf-Knopf läuft mit langem Befund über den Kasten hinaus (kein Umbruch).
const ueberlauf = fahre({ 'melder.css': CSS_GUT.replace('max-width: 100%; white-space: normal', 'white-space: nowrap') })
assert.equal(ueberlauf.code, 1)
assert.match(ueberlauf.aus, /✗ der Prüf-Knopf läuft über den Kasten hinaus/)
assert.doesNotMatch(ueberlauf.aus, /schwebt|leerer Kasten|Zeilen statt/, 'nur die Überlauf-Prüfung entscheidet')
// Ein kurzer Befund über TEXT passt wieder hinein, derselbe Kasten ist dann grün.
const kurz = fahre({ 'melder.css': CSS_GUT.replace('max-width: 100%; white-space: normal', 'white-space: nowrap') }, { TEXT: 'kurz' })
assert.equal(kurz.code, 0, kurz.aus)

// 4. Der Prüf-Knopf schwebt wieder (position ≠ static); der Übersichts-Knopf einzeln.
const schwebt = fahre({ 'melder.css': CSS_GUT.replace('.ak-melder { position: static;', '.ak-melder { position: relative;') })
assert.equal(schwebt.code, 1)
assert.match(schwebt.aus, /✗ der Prüf-Knopf schwebt noch \(relative\)/)
assert.doesNotMatch(schwebt.aus, /Übersichts-Knopf|leerer Kasten|über den Kasten/)
const uebSchwebt = fahre({ 'melder.css': CSS_GUT.replace('.ak-uebersicht { position: static; }', '.ak-uebersicht { position: absolute; }') })
assert.equal(uebSchwebt.code, 1)
assert.match(uebSchwebt.aus, /✗ der Übersichts-Knopf schwebt noch \(absolute\)/)
assert.doesNotMatch(uebSchwebt.aus, /Prüf-Knopf schwebt|leerer Kasten/)

// 5. Ein leerer Kasten bleibt sichtbar.
const leerSichtbar = fahre({ 'melder.css': CSS_GUT.replace(/\.ak-box:not[^\n]*\n/, '') })
assert.equal(leerSichtbar.code, 1)
assert.match(leerSichtbar.aus, /✗ ein leerer Kasten bleibt sichtbar \(block\)/)
assert.doesNotMatch(leerSichtbar.aus, /schwebt|über den Kasten|Zeilen statt/)

// 6. Der Kasten hat vier statt fünf Zeilen.
const vier = fahre({ 'box.js': BOX(ZEILEN.slice(0, 3).concat(['ak-such-fuss'])) })
assert.equal(vier.code, 1)
assert.match(vier.aus, /✗ 4 Zeilen statt fünf/)
const sechs = fahre({ 'box.js': BOX([...ZEILEN, 'ak-z-extra']) })
assert.match(sechs.aus, /✗ 6 Zeilen statt fünf/)

console.log('disney-kasten-bild.test: Grundfall, Klassenprobe, Überlauf, schwebende Knöpfe, leerer Kasten, Zeilenzahl')
