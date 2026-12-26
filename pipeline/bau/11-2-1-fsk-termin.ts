import { log, readJson } from '../lib/util.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import type { Fsk, Release, Title } from '../../shared/types.ts'
import { fskQuelleFehler } from './11-2-1-fsk-justwatch.ts'
import { fskFromAdnAge } from './titel-hilfen.ts'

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

/** showId → Altersangabe aus ADN-Katalog und -Kalender. */
export function adnAlterJeSerie(): Map<number, string> {
  const alter = new Map<number, string>()
  for (const datei of ['data/adn-catalog.json', 'data/adn.json'])
    for (const s of readJson<{ shows?: { showId: number; age?: string }[] }>(datei, {}).shows ?? []) if (s.age) alter.set(s.showId, s.age)
  return alter
}

/** Verlinkt eine Serie (TV, ONA) die ADN-Serienseite, gilt deren Altersangabe auch für den Titel. Folgen-Links (OVA, Special in fremder Serie) erben nichts. */
export function fskAusAdnSerie(titel: Title, alter: ReadonlyMap<number, string>): Fsk | undefined {
  if (titel.format !== 'TV' && titel.format !== 'ONA') return undefined
  const werte = new Set<Fsk>()
  for (const s of titel.streams ?? []) {
    const show = s.platform === 'adn' ? /\/video\/(\d+)(?:-[^/?#]*)?\/?(?:[?#]|$)/.exec(s.url)?.[1] : undefined
    const angabe = alter.get(Number(show))
    const stufe = angabe === undefined ? undefined : fskFromAdnAge(angabe)
    if (stufe !== undefined) werte.add(stufe)
  }
  return werte.size === 1 ? [...werte][0] : undefined
}

/** Läuft nach JustWatch und Franchise: ein vorhandener Wert (TMDB, Handzeile, Anbieter, Reihe) bleibt, gekennzeichnet wird mit `fskQuelle: 'termin'`. */
export function uebernehmeFskAusTermin(titles: Map<number, Title>, releases: readonly Release[]): void {
  const tmdb = mitHandvorrang(readJson<Record<string, { fsk?: Fsk }>>('data/tmdb-titles.json', {}))
  const tmdbFsk = (id: number) => tmdb[String(id)]?.fsk
  const jeTitel = new Map<number, Release[]>()
  for (const r of releases) if (r.fsk !== undefined) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  const alter = adnAlterJeSerie()
  let gesetzt = 0
  for (const t of titles.values()) {
    if (t.fsk !== undefined || tmdbFsk(t.id) !== undefined) continue
    // Widersprechen sich die Termine, entscheidet auch die Serienseite nicht.
    const termine = jeTitel.get(t.id)
    const stufe = termine ? fskAusTerminen(t.id, termine) : fskAusAdnSerie(t, alter)
    if (stufe === undefined) continue
    t.fsk = stufe
    t.fskQuelle = 'termin'
    gesetzt++
  }
  const fehler = fskQuelleFehler(titles.values(), tmdbFsk)
  if (fehler.length) throw new Error(`FSK aus dem Termin widerspricht der Zusicherung:\n${fehler.slice(0, 10).join('\n')}`)
  log(`FSK aus dem Termin: ${gesetzt} Titel ohne Freigabe ergänzt (Termine gleichen Werts oder ADN-Serienseite, gekennzeichnet)`)
}
