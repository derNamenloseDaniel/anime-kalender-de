/**
 * Was dieser Bau von der Seite nimmt, mit Grund (N184, 28.12.2026). Die Historie zählte „2 Titel weniger“, nannte aber weder die
 * Quarantäne (`meta.quarantaene`) noch Termine: Demon Slayer, Attack on Titan und One Punch Man fielen so neben der Zeile
 * „an einen anderen Titel verschoben“ durch. Verglichen wird mit dem zuletzt ausgelieferten Stand (`HEAD`).
 */
import { execFileSync } from 'node:child_process'
import type { Release } from '../../shared/types.ts'
import type { ZurueckgestellterTitel } from '../../shared/meta-typ.ts'
import { anzeigeName } from '../../shared/titles.ts'

type Titel = Parameters<typeof anzeigeName>[0] & { id: number }
type Termin = Pick<Release, 'slug' | 'titleId' | 'platform' | 'name'> & { schedule?: { firstEpisodeDate?: string } }

/** Mehr Zeilen je Art werden zu „… und N weitere“: ein Massenverlust soll die Historie-Zeile nicht sprengen. */
const HOECHSTENS = 20

export interface Stand {
  titel: Titel[]
  releases: Termin[]
}

export interface Fehlt {
  vorher: Stand
  jetzt: Stand
  /** Kennungen, deren Abgang erklärt ist: hinter dem Umschalter (`ohne-synchro.json`) oder per `zuAk` zusammengelegt. */
  erklaert: ReadonlySet<number>
  zurueckgestellt: readonly ZurueckgestellterTitel[]
  heute: string
}

export const gekuerzt = (zeilen: string[]): string[] => (zeilen.length > HOECHSTENS ? [...zeilen.slice(0, HOECHSTENS), `… und ${zeilen.length - HOECHSTENS} weitere`] : zeilen)

/**
 * Je verschwundenem Titel und je verschwundenem kommenden Termin eine Zeile. Ein Termin zählt nur, wenn derselbe Titel beim selben
 * Anbieter keinen mehr führt (neue Kennung des Termins ist kein Verlust).
 */
export function verschwunden({ vorher, jetzt, erklaert, zurueckgestellt, heute }: Fehlt): string[] {
  const da = new Set(jetzt.titel.map((t) => t.id))
  const quarantaene = new Map(zurueckgestellt.map((z) => [z.titleId, `zurückgestellt (Quarantäne: ${z.pruefung})`]))
  const titel = vorher.titel
    .filter((t) => !da.has(t.id) && !erklaert.has(t.id))
    .map((t) => `Titel von der Seite verschwunden: ${anzeigeName(t)} (${t.id}) – ${quarantaene.get(t.id) ?? 'ohne erkennbaren Grund'}`)
  const weg = (r: Termin) => `${r.titleId}|${r.platform}`
  const wege = new Set(jetzt.releases.map(weg))
  const slugs = new Set(jetzt.releases.map((r) => r.slug))
  const termine = vorher.releases
    .filter((r) => (r.schedule?.firstEpisodeDate ?? '') >= heute && !slugs.has(r.slug) && !wege.has(weg(r)) && !erklaert.has(r.titleId))
    .map((r) => `Kommender Termin verschwunden: ${r.name} (${r.slug}, ${r.schedule!.firstEpisodeDate}) – ${quarantaene.get(r.titleId) ?? 'ohne Nachfolger beim selben Anbieter'}`)
  return [...gekuerzt(titel), ...gekuerzt(termine)]
}

/** Eine ausgelieferte Liste aus `HEAD`; ohne Git oder Datei leer, dann meldet `verschwunden` nichts aus ihr. */
export function ausHead<T>(wurzel: string, datei: 'titles' | 'releases' | 'cartoons' | 'animationsfilme'): T[] {
  try {
    const text = execFileSync('git', ['show', `HEAD:public/data/${datei}.json`], { cwd: wurzel, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 60000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
    return JSON.parse(text) as T[]
  } catch (fehler) {
    console.warn(`[historie] ${datei}.json aus HEAD nicht lesbar, Verschwundenes daraus wird nicht genannt: ${String(fehler).split('\n')[0]}`)
    return []
  }
}
