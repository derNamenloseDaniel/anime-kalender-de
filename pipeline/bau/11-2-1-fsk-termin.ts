import { log, readJson } from '../lib/util.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import type { Fsk, Release, Title } from '../../shared/types.ts'
import { fskQuelleFehler } from './11-2-1-fsk-justwatch.ts'

/**
 * FSK eines Titels ohne Freigabe aus den eigenen Terminen: tragen alle Termine des Titels, die eine Freigabe haben
 * (ADN schreibt sie je Sendung, `fskFromAdnAge`), denselben Wert, ist das die Angabe des Anbieters für diesen Titel.
 * Ein Widerspruch zwischen Terminen ist kein Beleg, ebenso kein Termin mit Freigabe.
 */
export function fskAusTerminen(titelId: number, releases: readonly Release[]): Fsk | undefined {
  const werte = new Set<Fsk>()
  for (const r of releases) if (r.titleId === titelId && r.fsk !== undefined) werte.add(r.fsk)
  return werte.size === 1 ? [...werte][0] : undefined
}

/** Läuft nach JustWatch und Franchise: ein vorhandener Wert (TMDB, Handzeile, Anbieter, Reihe) bleibt, gekennzeichnet wird mit `fskQuelle: 'termin'`. */
export function uebernehmeFskAusTermin(titles: Map<number, Title>, releases: readonly Release[]): void {
  const tmdb = mitHandvorrang(readJson<Record<string, { fsk?: Fsk }>>('data/tmdb-titles.json', {}))
  const tmdbFsk = (id: number) => tmdb[String(id)]?.fsk
  const jeTitel = new Map<number, Release[]>()
  for (const r of releases) if (r.fsk !== undefined) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  let gesetzt = 0
  for (const t of titles.values()) {
    if (t.fsk !== undefined || tmdbFsk(t.id) !== undefined) continue
    const stufe = fskAusTerminen(t.id, jeTitel.get(t.id) ?? [])
    if (stufe === undefined) continue
    t.fsk = stufe
    t.fskQuelle = 'termin'
    gesetzt++
  }
  const fehler = fskQuelleFehler(titles.values(), tmdbFsk)
  if (fehler.length) throw new Error(`FSK aus dem Termin widerspricht der Zusicherung:\n${fehler.slice(0, 10).join('\n')}`)
  log(`FSK aus dem Termin: ${gesetzt} Titel ohne Freigabe ergänzt (alle Termine mit Freigabe gleicher Wert, gekennzeichnet)`)
}
