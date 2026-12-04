#!/usr/bin/env node
/**
 * Negativprobe zu `worker-cache-pruefen.cjs` (Prüfer-Befund 3 zu PR 5949, 04.12.2026): Der Wächter wird an Kopien des Workers
 * geprüft, nicht nur am echten Stand. Unverändert Exit 0; jede Mutation, die den Cache-Pfad von `?stand=1` löst, muss ihn rot machen.
 */
const { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { spawnSync } = require('node:child_process')

const quelle = join(__dirname, '..', 'worker', 'src')
const waechter = join(__dirname, 'worker-cache-pruefen.cjs')
let fehler = 0

function lauf(mutiere) {
  const ordner = mkdtempSync(join(tmpdir(), 'cache-waechter-'))
  try {
    cpSync(quelle, ordner, { recursive: true })
    if (mutiere) mutiere(ordner)
    return spawnSync(process.execPath, [waechter, ordner], { encoding: 'utf8', windowsHide: true }).status
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

function ersetze(datei, alt, neu) {
  return (ordner) => {
    const pfad = join(ordner, datei)
    const text = readFileSync(pfad, 'utf8')
    if (!text.includes(alt)) throw new Error(`Mutation trifft nicht: ${alt}`)
    writeFileSync(pfad, text.replace(alt, neu))
  }
}

function erwarte(text, ist, soll) {
  const ok = ist === soll
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text} (Exit ${ist}, erwartet ${soll})`)
  if (!ok) fehler++
}

const fassung = 'pruefung-stand-fassung.ts'
erwarte('unverändert: grün', lauf(null), 0)
erwarte('Schlüssel der wartenden Meldungen entfernt: rot', lauf(ersetze(fassung, 'schluessel: wartendSchluessel(request.url)', 'schluessel: request.url')), 1)
erwarte('Frist 300 → 1: rot', lauf(ersetze(fassung, 'ausCache(rechne, 300,', 'ausCache(rechne, 1,')), 1)
erwarte('Schlüssel ungueltig ohne v → mit v: rot', lauf(ersetze(fassung, "weg === 'ungueltig' ? ohneV(request.url)", "weg === 'ungueltig' ? request.url")), 1)
erwarte('?stand=1 ohne beantworteStand: rot', lauf(ersetze('pruefung-lesen.ts', "return await beantworteStand(k)", 'return antwort({})')), 1)

if (fehler) process.exit(1)
console.log('alles ok')
