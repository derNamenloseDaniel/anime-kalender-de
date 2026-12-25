/**
 * `data/wege-gewollt-entfernt.yaml`: Wege, deren deutsches Urteil ein PR gewollt zurückgenommen hat. Die Delta-Wache nennt sie, färbt
 * sich an ihnen aber nicht rot (`bestand-verluste.ts`, Klasse „gewollt entfernt“).
 *
 * Anders als `belege-entfernt.yaml` sperrt ein Eintrag nichts: Kommt der Weg mit einem Beleg zurück, zählt er wieder. Ein Eintrag ohne
 * Grund oder ohne Beleg erklärt nichts und wird genannt.
 */
import { existsSync, readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { plattformAusAdresse } from '../../shared/adresse-passt.ts'
import { sperrKern, type BelegEntfernt } from './sperr-kern.ts'

export interface GewolltEntfernt extends BelegEntfernt {
  /** Womit die Entfernung belegt ist: PR (`#7771`) oder Adresse der Quelle. */
  beleg: string
}

export interface GewollteWege {
  gueltig: GewolltEntfernt[]
  /** Je unbrauchbarem Eintrag eine Zeile mit dem, was fehlt. */
  maengel: string[]
}

const text = (w: unknown): w is string => typeof w === 'string' && w.trim().length > 0

function mangel(e: Partial<GewolltEntfernt> | null): string | undefined {
  if (!e || typeof e !== 'object') return 'kein Eintrag mit Feldern'
  if (!Number.isInteger(e.anilistId)) return 'anilistId fehlt'
  if (!text(e.url) || !plattformAusAdresse(e.url)) return 'url fehlt oder gehört keinem Anbieter'
  if (!text(e.grund)) return 'grund fehlt'
  if (!text(e.beleg) || !/#\d+|https:\/\/\S+/.test(e.beleg)) return 'beleg fehlt (PR „#1234“ oder Adresse)'
  if (!text(e.entferntAm) || !/^\d{4}-\d\d-\d\d$/.test(e.entferntAm)) return 'entferntAm fehlt (JJJJ-MM-TT in Anführungszeichen)'
  return undefined
}

/** Trennt brauchbare Einträge von unbrauchbaren; ein doppelter Weg zählt als Mangel. */
export function pruefeGewollteWege(roh: unknown): GewollteWege {
  if (roh === undefined || roh === null) return { gueltig: [], maengel: [] }
  if (!Array.isArray(roh)) return { gueltig: [], maengel: ['Datei ist keine Liste'] }
  const aus: GewollteWege = { gueltig: [], maengel: [] }
  const gesehen = new Set<string>()
  for (const [i, e] of (roh as GewolltEntfernt[]).entries()) {
    const schluessel = `${e?.anilistId}|${sperrKern(e?.url)}|${e?.url?.split?.('?')[1] ?? ''}`
    const was = mangel(e) ?? (gesehen.has(schluessel) ? 'doppelt' : undefined)
    if (was) aus.maengel.push(`Eintrag ${i + 1} (${e?.anilistId ?? '?'}): ${was}`)
    else aus.gueltig.push(e)
    gesehen.add(schluessel)
  }
  return aus
}

/** Eine fehlende Datei ist eine leere Liste (Wegwerf-Repos der Tests); dass die echte Liste da ist, prüft `pipeline/check-wege-gewollt-entfernt.ts`. */
export function ladeGewollteWege(datei: string): GewollteWege {
  return existsSync(datei) ? pruefeGewollteWege(yaml.load(readFileSync(datei, 'utf8'))) : { gueltig: [], maengel: [] }
}
