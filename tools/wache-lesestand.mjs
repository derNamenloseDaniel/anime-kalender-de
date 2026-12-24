/**
 * Wachzeile zum Lesestand der Sammelartikel (`data/sammelartikel-stand.json`, geschrieben vom Tageslauf über `pipeline/fetch-sammelartikel.ts`).
 *
 * Anlass (24.12.2026): Der Stand blieb auf main vom 16. bis 24.12. stehen, weil kein Fund des Tageslaufs mehr gemergt wurde; die Läufe selbst endeten grün.
 * Die Wochenwache (`tools/wache-woechentlich.mjs`, 96 h) läuft nur einmal je Woche, diese Zeile steht in jeder Wachphase (`tools/laeufe-aufraeumen.mjs`).
 *
 * Gelesen wird der Stand des Arbeitsordners, wie bei den Nachbarzeilen: Wer die Wache fährt, hat main vorher geholt.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const DATEI = 'data/sammelartikel-stand.json'
const STUNDE_MS = 3_600_000
/** Zwei Tage plus zwei Stunden: So lange dauert der Tageslauf bis zum Merge höchstens, ein einzelner ausgefallener Lauf ist noch kein Alarm. */
export const GRENZE_STUNDEN = 50
/** Ausgänge, nach denen der Lauf gelesen hat (`ausweichweg`: die jüngsten 25 Meldungen). Bei `pause`, `robots`, `fehler` gilt nur der jüngste gelesene Artikel (`stand`). */
const GELESEN = new Set(['ok', 'ausweichweg'])

/** Höchstens eine Zeile zum Inhalt der Datei; ohne lesbaren Zeitpunkt ist das selbst eine Zeile, nie Schweigen. */
export function lesestandBefund(stand, jetztMs) {
  const bis = GELESEN.has(stand.letzterAusgang) ? stand.letzterLauf : stand.stand
  const stunden = (jetztMs - Date.parse(bis)) / STUNDE_MS
  if (Number.isNaN(stunden)) return [`ALARM? ${DATEI}: kein lesbarer Zeitpunkt (${bis})`]
  if (stunden <= GRENZE_STUNDEN) return []
  return [`ALARM Sammelartikel nur bis ${bis} gelesen, vor ${(stunden / 24).toFixed(1)} Tagen (Grenze ${GRENZE_STUNDEN} h, letzter Ausgang ${stand.letzterAusgang ?? 'unbekannt'}): Kommt der Fund des Tageslaufs („Täglich — alle Quellen“) noch auf main?`]
}

export function lesestandZeilen(wurzel, jetztMs) {
  try {
    return lesestandBefund(JSON.parse(readFileSync(join(wurzel, DATEI), 'utf8')), jetztMs)
  } catch (fehler) {
    return [`ALARM? ${DATEI} nicht lesbar: ${String(fehler.message).split('\n')[0]}`]
  }
}
