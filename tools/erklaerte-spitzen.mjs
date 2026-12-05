/**
 * Erklärte Verbrauchsspitzen (`tools/erklaerte-spitzen.json`): eine Spitze, deren Ursache behoben und verlinkt ist,
 * zeigt die Wache als „erklärt: <Link>“ statt als Warnung. Sonst meldete sie dieselbe Spitze jeden Tag neu, solange
 * der Tag im 7-Tage-Fenster liegt (Wache 03./04.12.2026: Cron-CPU p99 vom 28.11. noch als Warnung, Ursache seit 26.11. behoben).
 *
 * Ein Eintrag gilt nur für seine `metrik` und Tage von `von` bis `bis` (UTC, beide einschließlich) und bis zum Ende
 * seines `ablauf`-Tages; danach (und für jeden anderen Tag) meldet die Wache wie zuvor.
 * Ohne Netz und ohne Exit, damit `tools/erklaerte-spitzen.test.mjs` es prüft.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const DATEI = fileURLToPath(new URL('./erklaerte-spitzen.json', import.meta.url))
const TAG_MS = 86_400_000
const FELDER = ['metrik', 'von', 'bis', 'ursache', 'link', 'ablauf']

/** Metriken, die die Bewertung kennt; ein Eintrag mit anderem Namen wäre wirkungslos und fiele nie auf. */
export const METRIKEN = ['cronP99Ms', 'cronMedian5Ms']

/** Liest und prüft die Einträge: fehlendes Feld, unbekannte Metrik, ungültiges Datum oder `von` nach `bis` werfen. */
export function ladeErklaerte(datei = DATEI) {
  const eintraege = JSON.parse(readFileSync(datei, 'utf8'))
  eintraege.forEach((e, i) => {
    for (const f of FELDER) if (!e[f]) throw new Error(`erklaerte-spitzen.json: Eintrag ${i} ohne „${f}“`)
    if (!METRIKEN.includes(e.metrik)) throw new Error(`erklaerte-spitzen.json: Eintrag ${i}: unbekannte Metrik „${e.metrik}“`)
    for (const f of ['von', 'bis', 'ablauf']) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e[f]) || Number.isNaN(Date.parse(e[f]))) throw new Error(`erklaerte-spitzen.json: Eintrag ${i}: „${f}“ kein Datum`)
    }
    if (e.von > e.bis) throw new Error(`erklaerte-spitzen.json: Eintrag ${i}: von nach bis`)
  })
  return eintraege
}

/** `ablauf` gilt den ganzen Tag (UTC) mit. */
const abgelaufen = (e, jetztMs) => jetztMs >= Date.parse(e.ablauf) + TAG_MS

/** Der gültige Eintrag, der `metrik` am UTC-Tag `datum` (`JJJJ-MM-TT`) erklärt, sonst `undefined`. */
export function erklaerung(eintraege, metrik, datum, jetztMs) {
  return eintraege.find((e) => e.metrik === metrik && datum >= e.von && datum <= e.bis && !abgelaufen(e, jetztMs))
}

/** Die Protokollzeile einer erklärten Spitze; `beschreibung` nennt Wert und Tag. */
export const erklaertZeile = (e, beschreibung) => `${beschreibung} — erklärt: ${e.link} (${e.ursache}; gilt bis ${e.ablauf})`
