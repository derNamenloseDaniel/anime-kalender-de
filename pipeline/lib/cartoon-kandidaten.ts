/**
 * Welche Serien `fetch-cartoons.ts` bei TMDB erfragt: je Lauf eine `discover/tv`-Abfrage. Rein, ohne Netz; den Abruf bringt der Aufrufer mit.
 *
 * Daniel, 25.12.2026, an „Miraculous Stellar Force“ (französisch, in Produktion, ohne Startdatum): „finde weitere titel die bei uns
 * fehlen und füg alle hinzu“. Seitdem alle Originalsprachen außer den Anime-Sprachen, alle Jahre, und Angekündigtes auch ohne Datum.
 */

/** Das Animations-Genre bei TMDB. */
export const ANIMATION = 16

/** Diese Sprachen führt der Anime-Weg (AniList, aniSearch); `cn` ist TMDBs Kürzel für Kantonesisch. */
export const ANIME_SPRACHEN = new Set(['ja', 'zh', 'ko', 'cn'])

/** Angekündigtes hat noch keinen deutschen Anbieter; aufgenommen wird nur, wo eine deutsche Fassung üblich ist. */
export const ANKUENDIGT_SPRACHEN = new Set(['en', 'fr', 'de', 'es', 'it', 'pt', 'nl', 'sv', 'da', 'no', 'fi'])

/** Die TMDB-Anbieterarten für Deutschland: Suche und Einzelabruf lesen dieselben. */
export const ANBIETERARTEN = ['flatrate', 'free', 'ads', 'buy', 'rent'] as const

export interface DiscoverTreffer {
  id?: number
  original_language?: string
  first_air_date?: string
}

export interface DiscoverSeite {
  results?: DiscoverTreffer[]
  total_pages?: number
}

export interface KandidatenLauf {
  was: string
  basis: string
  /** Grund, warum dieser Lauf den Treffer nicht nimmt; ohne Grund ist er Kandidat. */
  grund: (t: DiscoverTreffer) => string | undefined
}

const animeSprache = (t: DiscoverTreffer): string | undefined =>
  ANIME_SPRACHEN.has(t.original_language ?? '') ? 'japanisch, chinesisch oder koreanisch (Anime-Weg)' : undefined

const unueblich = (t: DiscoverTreffer): string | undefined =>
  animeSprache(t) ?? (ANKUENDIGT_SPRACHEN.has(t.original_language ?? '') ? undefined : 'angekündigt in einer Sprache ohne übliche deutsche Fassung')

export function kandidatenLaeufe(heute: string, abJahr?: number): KandidatenLauf[] {
  const ab = abJahr ? `&first_air_date.gte=${abJahr}-01-01` : ''
  return [
    {
      was: 'in Deutschland verfügbar',
      basis: `with_genres=${ANIMATION}&watch_region=DE&with_watch_monetization_types=${ANBIETERARTEN.join('|')}${ab}`,
      grund: animeSprache,
    },
    {
      was: 'angekündigt mit Datum',
      basis: `with_genres=${ANIMATION}&first_air_date.gte=${heute}`,
      grund: unueblich,
    },
    {
      /* TMDB: 1 = geplant, 2 = in Produktion. Darunter sind auch laufende alte Serien, die hier nicht „angekündigt“ sind. */
      was: 'angekündigt ohne Datum',
      basis: `with_genres=${ANIMATION}&with_status=1|2`,
      grund: (t) => (t.first_air_date ? 'geplant oder in Produktion, aber mit Startdatum' : unueblich(t)),
    },
  ]
}

/** `verworfen` sammelt je Kennung, die kein Lauf genommen hat, den ersten Grund. */
export async function sammleKandidaten(
  laeufe: KandidatenLauf[],
  holeSeite: (basis: string, seite: number) => Promise<DiscoverSeite | null>,
  melde: (text: string) => void,
  verworfen: Map<number, string> = new Map(),
): Promise<number[]> {
  const ids = new Set<number>()
  for (const lauf of laeufe) {
    let seite = 1
    let gesamt = 0
    /* TMDB gibt höchstens 500 Seiten heraus; darüber antwortet es mit Fehler. */
    for (; seite <= 500; seite++) {
      const daten = await holeSeite(lauf.basis, seite)
      if (!daten?.results?.length) break
      for (const e of daten.results) {
        if (!e.id) continue
        const grund = lauf.grund(e)
        if (!grund) ids.add(e.id)
        else if (!verworfen.has(e.id)) verworfen.set(e.id, grund)
      }
      gesamt = daten.total_pages ?? seite
      if (seite >= gesamt) break
    }
    melde(`  ${lauf.was}: ${seite} von ${gesamt} Seite(n)`)
    if (gesamt > 500) melde(`  WARNUNG: ${lauf.was} hat ${gesamt} Seiten, TMDB gibt nur 500 heraus — der Rest fehlt`)
  }
  for (const id of ids) verworfen.delete(id)
  return [...ids]
}

/** „Grund: Zahl“ je verworfenem Grund, für das Log. */
export function zaehleGruende(verworfen: Map<number, string>): string[] {
  const je = new Map<string, number>()
  for (const grund of verworfen.values()) je.set(grund, (je.get(grund) ?? 0) + 1)
  return [...je].sort((a, b) => b[1] - a[1]).map(([grund, zahl]) => `${grund}: ${zahl}`)
}

/**
 * Angekündigte ohne Datum fallen aus den Läufen, sobald TMDB ihren Status ändert; ohne erneuten Abruf blieben sie für immer „geplant“.
 */
export function mitDatumslosen(ids: number[], bestand: { tmdbId: number; start?: string; anbieterDe: string[]; tmdbTot?: string }[]): number[] {
  return [...new Set([...ids, ...bestand.filter((e) => !e.start && !e.anbieterDe.length && !e.tmdbTot).map((e) => e.tmdbId)])]
}
