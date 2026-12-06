#!/usr/bin/env node
/**
 * Wächter (06.12.2026): kein getrackter Pfad unter prtext/. Abgabe-Texte (pr.md, bericht.md) gehören nur in die Wurzel des Zweigs
 * `prtext/<auftrag>` der Cloud-Abgabe (tools/cloud-abgabe.mjs); drei bericht.md waren bis #6183 als Ordner im Baum gelandet.
 * Die Vorprüfung (`prtextRot` in tools/pr-vorpruefung.mjs) fängt das nur dort, wo sie läuft; dieser Wächter steht in
 * tools/check-logic-liste.txt (Ort „pr“) und hält damit auch PRs, die die Action cloud-abgabe.yml anlegt.
 *
 *   node tools/prtext-im-baum.mjs                  prüfen (Exit 1, wenn ein Pfad unter prtext/ getrackt ist)
 *   node tools/prtext-im-baum.mjs --quelle <ordner> anderes Git-Repo (für den Test)
 */
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PRTEXT } from './cloud-abgabe.mjs'

/** Die Pfade, die unter prtext/ liegen (Präfix am Anfang, mit Schrägstrich). */
export function prtextPfade(pfade) {
  return pfade.filter((p) => p.startsWith(PRTEXT))
}

function getrackt(quelle) {
  return execFileSync('git', ['-C', quelle, 'ls-files', '-z'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 28 }).split('\0').filter(Boolean)
}

function main(argv) {
  const i = argv.indexOf('--quelle')
  const quelle = i >= 0 ? resolve(argv[i + 1]) : resolve(import.meta.dirname, '..')
  const funde = prtextPfade(getrackt(quelle))
  if (!funde.length) {
    console.log(`prtext-im-baum: kein Pfad unter ${PRTEXT} getrackt.`)
    return 0
  }
  for (const f of funde) console.error(`  ✖ ${f}`)
  console.error(`prtext-im-baum: ${funde.length} Pfade unter ${PRTEXT} im Baum. Abgabe-Texte gehören nur in den Zweig ${PRTEXT}<auftrag>; Dateien entfernen.`)
  return 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2))
