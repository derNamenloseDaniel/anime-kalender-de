import { genreFehlt } from './tmdb-genre.ts'
import { kinoFehlt } from './tmdb-kino-zuletzt.ts'
import { neusucheFaellig, type Vermerk404 } from './tmdb-folgen-404.ts'

type Eintrag = { tmdbId?: number; kind?: string; suchfehler?: true; genreIds?: number[]; kinoDe?: string[]; fetchedAt?: string; miss?: true; fehlschlaege?: number; inhaltAm?: string }

/** Längster Abstand zweier Suchen nach einem Titel, den TMDB nicht kennt. */
export const FEHLSCHLAG_HOECHSTENS_TAGE = 112

export type FaelligOptionen = {
  handIds: Set<number>
  nurOhneEintrag: boolean
  force: boolean
  /** Treffer mit Kennung sind älter als diese Zeit fällig. */
  grenze: string
  /** Fehlschläge ohne Kennung werden früher wiedervorgelegt. */
  grenzeFehlschlag: string
  /** Vermerke aus `data/tmdb-folgen-404.json` je Titel: Eintrag mit toter Kennung wird neu gesucht, nicht geparkt. */
  tot?: Record<string, Vermerk404>
  /**
   * Fehlschläge von vor der Film-Nachsuche (`vor`, ISO-Zeit) für Titel, die ein Film sein könnten (`ids`): sie kommen nach den toten Kennungen
   * und vor allem anderen dran, denn nur sie profitieren von der neuen Regel; ein Wochenlauf mit Limit 400 wäre sonst Wochen am Rückstau.
   */
  /** Eintrag mit künftigem Kinostart binnen der Grundfrist (`terminNahFaellig`): kommt früher wieder und vor den übrigen. */
  terminNah?: (e: Eintrag) => boolean
  filmNeusuche?: { ids: ReadonlySet<number>; vor: string }
  /** Laufende, nahe und terminierte Titel (`lib/dringend.ts`): sie kommen vor dem Rückstand, ihre Fehlschläge bleiben bei `grenzeFehlschlag`. */
  dringend?: ReadonlySet<number>
}

/**
 * Bis wann ein Eintrag ohne Kennung oder Genre zurückliegen muss. Ein wiederholter Fehlschlag eines nicht dringenden Titels wartet doppelt so lange wie
 * der vorige (7, 14, 28, 56, höchstens `FEHLSCHLAG_HOECHSTENS_TAGE` Tage): jede Woche dieselbe Suche verdrängte sonst die Titel, die gerade laufen.
 */
function fehlschlagGrenze(id: number, e: Eintrag, o: FaelligOptionen): string {
  const n = e.fehlschlaege ?? 1
  if (e.tmdbId || !e.miss || n < 2 || o.dringend?.has(id)) return o.grenzeFehlschlag
  const tage = Math.min(7 * 2 ** (n - 1), FEHLSCHLAG_HOECHSTENS_TAGE)
  return new Date(Date.parse(o.grenzeFehlschlag) - (tage - 7) * 86400_000).toISOString()
}

/** Ein Fehlschlag von vor der Film-Nachsuche bei einem möglichen Film. */
function filmNeusucheFaellig(id: number, e: Eintrag | undefined, o: FaelligOptionen): boolean {
  const f = o.filmNeusuche
  return !!f && f.ids.has(id) && !!e && !e.tmdbId && (e.fetchedAt ?? '') < f.vor
}

/** Die Titel, die dieser Lauf neu abfragt: tote Kennungen zuerst, dann Kinostart binnen der Frist, dann die dringenden, dann ältester Abruf zuerst, nie geholte ganz vorn. */
export function faelligeTitel<T extends { id: number }>(titles: T[], cache: Record<string, Eintrag>, o: FaelligOptionen): T[] {
  /* Tote Kennungen zuerst: sie liefern nichts, solange sie stehen, und ein kleines Limit trifft sie sicher. */
  const nah = (id: number): boolean => !!cache[id] && !!o.terminNah?.(cache[id])
  const tot = (t: { id: number }): boolean => neusucheFaellig(o.tot?.[String(t.id)], cache[t.id])
  return titles
    .filter((t) => {
      const e = cache[t.id]
      const vonHand = o.handIds.has(t.id)
      /* Eine Handzeile ohne Kennung (`ohne`) wird nie gesucht, sonst gewinnt der Fehltreffer wieder. Mit Kennung läuft der Titel im Takt aller anderen. */
      if (vonHand && !e?.tmdbId) return false
      if (o.nurOhneEintrag) return !e
      if (o.force || !e || (vonHand && !e.inhaltAm) || e.suchfehler || kinoFehlt(e) || tot(t) || filmNeusucheFaellig(t.id, e, o) || nah(t.id)) return true
      /* Ohne Genre zählt wie ein Fehlschlag: bald wieder, aber nicht in jedem Lauf (dauerhaft scheiternder Detailabruf). */
      return (e.fetchedAt ?? '') < (e.tmdbId && !genreFehlt(e) ? o.grenze : fehlschlagGrenze(t.id, e, o))
    })
    .sort(
      (a, b) =>
        Number(tot(b)) - Number(tot(a)) ||
        Number(filmNeusucheFaellig(b.id, cache[b.id], o)) - Number(filmNeusucheFaellig(a.id, cache[a.id], o)) ||
        Number(nah(b.id)) - Number(nah(a.id)) ||
        Number(!!o.dringend?.has(b.id)) - Number(!!o.dringend?.has(a.id)) ||
        (cache[a.id]?.fetchedAt ?? '').localeCompare(cache[b.id]?.fetchedAt ?? ''),
    )
}
