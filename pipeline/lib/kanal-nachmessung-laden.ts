/**
 * Kanal-Adressen mit Ja für `fetch-pruefungen.ts`: die des Lesers (`kanalJaAdressKerne`) plus die der offenen Nachmessungen aus
 * `data/erneut-melden.yaml` (`kanal: true`, 06.12.2026). Eigene Datei, damit `kanal-titel.ts` ohne Dateizugriff bleibt und `fetch-pruefungen.ts` nicht wächst.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { DubCheck } from './dub-confirmed.ts'
import { kanalJaAdressKerne, offeneKanalNachmessungen } from './kanal-titel.ts'

export { kanalOhneAussage } from './kanal-titel.ts'
export { ladeWiedervorlageSeit } from './beleg-datum-vorruecken.ts'

/** Wie `kanalJaAdressKerne(checks)`, dazu die Adressen offener Kanal-Nachmessungen aus `<wurzel>/data/erneut-melden.yaml` (fehlt sie: nur das Übliche). */
export function ladeKanalJa(checks: DubCheck[], wurzel: string): Set<string> {
  let liste: Parameters<typeof offeneKanalNachmessungen>[0] = []
  try {
    liste = (yaml.load(readFileSync(resolve(wurzel, 'data/erneut-melden.yaml'), 'utf8')) as typeof liste | null) ?? []
  } catch {
    /* Ohne Datei keine Nachmessung. */
  }
  return kanalJaAdressKerne(checks, offeneKanalNachmessungen(liste, checks))
}
