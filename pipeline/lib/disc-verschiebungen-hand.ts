/**
 * Verschiebungen, die nur in den Handdateien stehen: Die Tabelle eines Sammelartikels liegt nicht in
 * `data/proposals/anime2you.json` (Artikel nicht abgerufen oder aus dem Bestand gefallen), oder ihre Zeile trägt einen
 * anderen Namen als unser Eintrag. Dieselbe Form wie ein Vorschlag, damit `verschiebungenAnwenden` sie wie die
 * abgerufenen Artikel verkettet — der Titel einer Zeile ist hier unser Name (`discSchluessel`).
 */
import { readJson } from './util.ts'
import type { VerschiebungsArtikel } from './disc-verschiebungen.ts'

export function verschiebungsArtikelVonHand(pfad = 'data/disc-verschiebungen-hand.json'): VerschiebungsArtikel[] {
  return readJson<{ artikel?: VerschiebungsArtikel[] }>(pfad, {}).artikel ?? []
}
