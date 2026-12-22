/**
 * Drei Bremsen beim Start in Läufen mit vielen Prozessen (22.12.2026). Geladen per `NODE_OPTIONS=--require` über tools/sperre-umgebung.mjs, also nur in
 * check:logic und tests-alle samt deren Unterprozessen. Nur Tempo: Ohne diese Datei laufen dieselben Programme mit demselben Ergebnis.
 */
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { registerHooks } = require('node:module')

/*
 * 1. Der Übersetzungs-Cache (`<temp>/tsx-<uid>/<zeit>-<sha1>`), den alle Prüfungen eines Laufs teilen (tools/temp-lauf.mjs).
 * tsx schreibt einen Eintrag direkt an sein Ziel. Ein zweiter Prozess liest ihn halb geschrieben, hält ihn für kaputt und löscht ihn, und ein `process.exit`
 * bricht das Schreiben ab (gemessen: 1273 gelöschte Einträge in einem Viertel des Laufs). Darum hier: sofort und über eine Zwischendatei schreiben
 * (ein Leser sieht nichts oder alles) und nie löschen (auch kein Ablauf nach einer gestellten Uhr; den Ordner löscht der Lauf am Ende).
 * Der Schlüssel ist der Hash aus Quelltext und Optionen, ein geänderter Quelltext trifft nie einen alten Eintrag. Andere Pfade gehen unverändert an Node.
 */
const EINTRAG = /[\\/]tsx-[^\\/]+[\\/]\d+-[0-9a-f]{40}$/
const imCache = (p) => typeof p === 'string' && EINTRAG.test(p)

// Die Originale jetzt festhalten: Tests ersetzen `fs.writeFileSync` später durch Attrappen.
const { renameSync, writeFileSync } = fs
const { unlink, writeFile } = fs.promises

fs.promises.writeFile = async function (ziel, inhalt, ...rest) {
  if (!imCache(ziel)) return writeFile.call(this, ziel, inhalt, ...rest)
  const zwischen = `${ziel}.${process.pid}`
  writeFileSync(zwischen, inhalt)
  renameSync(zwischen, ziel)
}

fs.promises.unlink = async function (ziel) {
  if (!imCache(ziel)) return unlink.call(this, ziel)
}

/*
 * 2. `node <tsx/cli> <skript> …` (so starten über 100 Prüfungen ihr Skript als eigenen Prozess): Das CLI startet dafür einen zweiten Node-Prozess
 * (gemessen: rund 60 ms, 558 Mal je Lauf). Steht hinter dem CLI gleich das Skript, läuft es hier im selben Prozess mit demselben Lader. Beginnt das
 * Argument mit „-“ (Schalter für Node oder tsx), übernimmt das echte CLI.
 */
const CLI = /[\\/]node_modules[\\/]tsx[\\/]dist[\\/]cli\.mjs$/
const [, start = '', skript = ''] = process.argv

const direktStart = CLI.test(start) && skript !== '' && !skript.startsWith('-')

if (registerHooks && direktStart) {
  const cli = pathToFileURL(fs.realpathSync(start)).href
  const direkt = `
    import './loader.mjs'
    import { runMain } from 'node:module'
    import { resolve } from 'node:path'
    process.argv.splice(1, 1)
    process.argv[1] = resolve(process.argv[1])
    runMain()
  `
  registerHooks({
    load: (url, kontext, weiter) => (url === cli ? { format: 'module', source: direkt, shortCircuit: true } : weiter(url, kontext)),
  })
}

/*
 * 3. `import ts from 'typescript'`: Vor dem Laden durchsucht Node die 9 MB nach Exportnamen (gemessen: 780 statt 390 ms je Prozess). Alle Aufrufer nehmen nur
 * den Standardexport; der Import bekommt darum ein Modul, das genau ihn über `require` weiterreicht. `require('typescript')` selbst bleibt unberührt.
 * Nur in Prozessen mit tsx-Lader: Der setzt selbst `registerHooks`. In reinem Node bräche ein Haken jedes Skript, das `module.register` nutzt
 * (Node 22: „loadSync is not a function“, tools/datenqualitaet-messen.mjs).
 */
const mitTsx = direktStart || process.execArgv.some((a) => a === 'tsx' || /[\\/]node_modules[\\/]tsx[\\/]/.test(a))
const TYPESCRIPT = /\/node_modules\/typescript\/lib\/typescript\.js$/
if (registerHooks && mitTsx) {
  registerHooks({
    load(url, kontext, weiter) {
      if (!TYPESCRIPT.test(url) || !kontext.conditions?.includes('import')) return weiter(url, kontext)
      return { format: 'module', source: "import { createRequire } from 'node:module'\nexport default createRequire(import.meta.url)('./typescript.js')\n", shortCircuit: true }
    },
  })
}
