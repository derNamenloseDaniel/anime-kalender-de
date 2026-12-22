/**
 * Schützt den Übersetzungs-Cache von tsx (`<temp>/tsx-<uid>/<zeit>-<sha1>`) in Läufen mit vielen gleichzeitigen Prüfungen (22.12.2026).
 *
 * Alle Prüfungen eines Laufs teilen den Cache (gemeinsamer Temp-Ordner, tools/temp-lauf.mjs), er wurde aber nie warm: tsx schreibt einen Eintrag mit
 * `fs.promises.writeFile` direkt an sein Ziel. Ein zweiter Prozess liest ihn halb geschrieben, hält ihn für kaputt und löscht ihn, und ein `process.exit`
 * bricht das Schreiben ab. Gemessen: rund 1270 gelöschte Einträge in einem Viertel des Laufs, esbuild übersetzte dieselben Dateien immer wieder (über 180 s je Lauf).
 *
 * Darum, nur für Pfade im tsx-Cache: Schreiben sofort und über eine Zwischendatei mit Umbenennen (ein Leser sieht nichts oder alles), Löschen gar nicht
 * (auch kein Ablauf nach einer gestellten Uhr; den Ordner löscht der Lauf am Ende). Alles andere geht unverändert an Node.
 * Der Schlüssel des Eintrags ist der Hash aus Quelltext und Optionen, ein geänderter Quelltext trifft also nie einen alten Eintrag.
 *
 * Geladen per `NODE_OPTIONS=--require` über tools/sperre-umgebung.mjs (check:logic und tests-alle).
 */
const fs = require('node:fs')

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
