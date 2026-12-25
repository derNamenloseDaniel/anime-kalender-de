/**
 * **Fehlt bei uns eine Animationsserie?** Stichprobe bei TMDB ohne die Filter des Abrufs (Daniel, 25.12.2026: „Miraculous Stellar Force“
 * war nicht auf der Seite). Gefragt wird nach dem, was in Deutschland beliebt ist, und nach allem in Produktion, in jeder Sprache.
 * Ein Treffer gilt als gedeckt, wenn er in einer der drei Bestandsdateien steht oder einen benannten Ausschlussgrund hat.
 */
import { ANIMATION, ANIME_SPRACHEN, ANKUENDIGT_SPRACHEN, zaehleGruende, type DiscoverTreffer } from './cartoon-kandidaten.ts'
import { titelSchluessel } from './zuordnung.ts'

export interface LueckenTreffer extends DiscoverTreffer {
  name?: string
  original_name?: string
}

export interface LueckenProbe {
  basis: string
  seiten: number
  /** Nur bei Angekündigtem zählen Sprache und Startdatum als Ausschlussgrund. */
  angekuendigt: boolean
}

/* Bewusst ausgeschrieben statt aus `kandidatenLaeufe` genommen: Ein Fehler dort darf die Stichprobe nicht mitverengen. */
export const LUECKEN_PROBEN: LueckenProbe[] = [
  { basis: `with_genres=${ANIMATION}&watch_region=DE&with_watch_monetization_types=flatrate|free|ads|buy|rent`, seiten: 10, angekuendigt: false },
  { basis: `with_genres=${ANIMATION}&with_status=2`, seiten: 60, angekuendigt: true },
]

export interface Bekannt {
  /** `tmdbId` aus `data/cartoons.json` und `data/tmdb-titles.json`. */
  tmdbIds: Set<number>
  /** `titelSchluessel` aller Namen aus `titles.json` und `ohne-synchro.json`. */
  namen: Set<string>
}

export function ausschlussGrund(t: LueckenTreffer, angekuendigt: boolean, heute: string): string | undefined {
  if (ANIME_SPRACHEN.has(t.original_language ?? '')) return 'Anime-Sprache'
  if (!angekuendigt) return undefined
  if (t.first_air_date && t.first_air_date < heute) return 'schon gestartet, nicht in Deutschland'
  return ANKUENDIGT_SPRACHEN.has(t.original_language ?? '') ? undefined : 'Sprache ohne übliche deutsche Fassung'
}

export function findeLuecken(treffer: LueckenTreffer[], angekuendigt: boolean, bekannt: Bekannt, heute: string): { fehlt: LueckenTreffer[]; ausgeschlossen: Map<number, string> } {
  const fehlt: LueckenTreffer[] = []
  const ausgeschlossen = new Map<number, string>()
  for (const t of treffer) {
    if (!t.id || bekannt.tmdbIds.has(t.id)) continue
    /* Der Schlüssel behält nur lateinische Zeichen: ein kyrillischer Name wird leer und darf nichts decken. */
    if ([t.name, t.original_name].some((n) => n && titelSchluessel(n).length > 1 && bekannt.namen.has(titelSchluessel(n)))) continue
    const grund = ausschlussGrund(t, angekuendigt, heute)
    if (grund) ausgeschlossen.set(t.id, grund)
    else fehlt.push(t)
  }
  return { fehlt, ausgeschlossen }
}

export interface LueckenAusgabe {
  log: (text: string) => void
  warn: (text: string) => void
}

/** Fährt alle Proben und nennt die Lücken und die Ausgeschlossenen je Grund; ohne Antwort heißt es „nicht geprüft“, nie „keine Lücke“. */
export async function meldeLuecken(
  holeSeite: (basis: string, seite: number) => Promise<{ results?: LueckenTreffer[]; total_pages?: number } | null>,
  bekannt: Bekannt,
  heute: string,
  { log, warn }: LueckenAusgabe,
): Promise<number> {
  const fehlt = new Map<number, LueckenTreffer>()
  const ausgeschlossen = new Map<number, string>()
  let ohneAntwort = 0
  for (const probe of LUECKEN_PROBEN) {
    for (let seite = 1; seite <= probe.seiten; seite++) {
      const daten = await holeSeite(probe.basis, seite)
      if (!daten) ohneAntwort++
      if (!daten?.results?.length) break
      const fund = findeLuecken(daten.results, probe.angekuendigt, bekannt, heute)
      for (const t of fund.fehlt) fehlt.set(t.id!, t)
      for (const [id, grund] of fund.ausgeschlossen) ausgeschlossen.set(id, grund)
      if (seite >= (daten.total_pages ?? seite)) break
    }
  }
  for (const id of fehlt.keys()) ausgeschlossen.delete(id)
  for (const zeile of zaehleGruende(ausgeschlossen)) log(`  Lücken-Stichprobe, ausgeschlossen, ${zeile}`)
  if (ohneAntwort) warn(`WARNUNG: Lücken-Stichprobe: ${ohneAntwort} Abfrage(n) ohne Antwort, insoweit nicht geprüft`)
  if (fehlt.size) {
    const namen = [...fehlt.values()].slice(0, 30).map((t) => `${t.name ?? t.original_name} (TMDB ${t.id})`)
    warn(`WARNUNG: Lücken-Stichprobe: ${fehlt.size} Animationsserie(n) bei TMDB fehlen bei uns ohne Ausschlussgrund: ${namen.join(' · ')}`)
  } else if (!ohneAntwort) log('  Lücken-Stichprobe: keine Lücke')
  return fehlt.size
}
