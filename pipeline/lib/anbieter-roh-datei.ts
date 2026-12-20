import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROH_DATEI, schreibeRohText, type RohBestand } from './anbieter-roh.ts'
import { log, ROOT } from './util.ts'

/** Der Rohbestand aus `data/anbieter-roh.json`; leer, wo die Datei fehlt. */
export function ladeRoh(wurzel = ROOT): RohBestand {
  const datei = resolve(wurzel, ROH_DATEI)
  return existsSync(datei) ? (JSON.parse(readFileSync(datei, 'utf8')) as RohBestand) : {}
}

/** Schreibt den Rohbestand, nur wenn sich der Text ändert (kein Diff ohne Neues). */
export function schreibeRoh(bestand: RohBestand, wurzel = ROOT): boolean {
  const datei = resolve(wurzel, ROH_DATEI)
  const text = schreibeRohText(bestand)
  if (existsSync(datei) && readFileSync(datei, 'utf8') === text) return false
  writeFileSync(datei, text)
  const seiten = Object.values(bestand).reduce((n, p) => n + Object.keys(p).length, 0)
  const folgen = Object.values(bestand).reduce((n, p) => n + Object.values(p).reduce((m, s) => m + Object.keys(s.folgen).length, 0), 0)
  log(`Anbieter-Rohbestand: ${seiten} Seiten, ${folgen} Folgen (${(text.length / 1024).toFixed(1)} KB)`)
  return true
}
