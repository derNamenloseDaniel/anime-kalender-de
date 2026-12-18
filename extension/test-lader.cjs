/**
 * Gemeinsamer Lader für Sandkasten-Tests der Erweiterung: die Skripte kommen in der Reihenfolge aus
 * `manifest.json` (content_scripts), die der Browser auch sieht, nie in einer eigenen Reihenfolge des Tests.
 */
const { existsSync, readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')

const manifest = JSON.parse(readFileSync(join(__dirname, 'manifest.json'), 'utf8'))

/** Dateien der content_scripts-Gruppe, die `ziel` enthält, bis einschließlich `ziel`; `nur` wählt aus (Manifest-Reihenfolge bleibt). */
function skripteBis(ziel, { nur } = {}) {
  const gruppe = manifest.content_scripts.find((c) => c.js.includes(ziel))
  if (!gruppe) throw new Error(`${ziel} steht in keiner content_scripts-Gruppe von manifest.json`)
  const bisZiel = gruppe.js.slice(0, gruppe.js.indexOf(ziel) + 1)
  if (!nur) return bisZiel
  const fehlt = nur.filter((d) => !bisZiel.includes(d))
  if (fehlt.length > 0) throw new Error(`nicht vor ${ziel} im Manifest: ${fehlt.join(', ')}`)
  return bisZiel.filter((d) => nur.includes(d))
}

/**
 * Amazon-Quellen (`amazon*.js`) der content_scripts-Gruppe, die `ziel` enthält, in Manifest-Reihenfolge — keine
 * zweite Liste im Test: Wird eine Datei geteilt oder umbenannt, ändert sich nur das Manifest. Standard ist die
 * Seiten-Gruppe (`amazon.js`); `amazon-leser.js` steht in einer eigenen Gruppe.
 */
function amazonQuellen(ziel = 'amazon.js', { inhalt = manifest, ordner = __dirname } = {}) {
  const gruppe = inhalt.content_scripts.find((c) => c.js.includes(ziel))
  if (!gruppe) throw new Error(`${ziel} steht in keiner content_scripts-Gruppe von manifest.json`)
  const dateien = gruppe.js.filter((d) => /^amazon[\w-]*\.js$/.test(d))
  if (dateien.length === 0) throw new Error(`keine Amazon-Quelle in der content_scripts-Gruppe von ${ziel}`)
  for (const datei of dateien) {
    if (!existsSync(join(ordner, datei))) throw new Error(`Amazon-Quelle ${datei} aus manifest.json fehlt im Ordner extension/`)
  }
  return dateien
}

/** Der Quelltext der Amazon-Quellen aus `amazonQuellen(ziel)` hintereinander (ohne Trenner, wie ein `+` der Tests). */
function amazonQuelltext(ziel = 'amazon.js') {
  return amazonQuellen(ziel)
    .map((d) => readFileSync(join(__dirname, d), 'utf8'))
    .join('')
}

/** Führt die Dateien der Reihe nach im Kontext aus. */
function ladeSkripte(kontext, dateien) {
  for (const datei of dateien) vm.runInContext(readFileSync(join(__dirname, datei), 'utf8'), kontext, { filename: datei })
}

module.exports = { skripteBis, ladeSkripte, amazonQuellen, amazonQuelltext }
