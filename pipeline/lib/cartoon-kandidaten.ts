/**
 * Welche Serien `fetch-cartoons.ts` bei TMDB erfragt: je Lauf eine `discover/tv`-Abfrage. Rein, ohne Netz; den Abruf bringt der Aufrufer mit.
 */

/** Das Animations-Genre bei TMDB. */
export const ANIMATION = 16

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
}

export function kandidatenLaeufe(heute: string, abJahr: number): KandidatenLauf[] {
  return [
    {
      was: 'in Deutschland verfügbar',
      basis:
        `with_genres=${ANIMATION}&with_original_language=en&first_air_date.gte=${abJahr}-01-01` +
        `&watch_region=DE&with_watch_monetization_types=flatrate|buy|rent`,
    },
    {
      was: 'angekündigt',
      basis: `with_genres=${ANIMATION}&with_original_language=en&first_air_date.gte=${heute}`,
    },
  ]
}

export async function sammleKandidaten(
  laeufe: KandidatenLauf[],
  holeSeite: (basis: string, seite: number) => Promise<DiscoverSeite | null>,
  melde: (text: string) => void,
): Promise<number[]> {
  const ids = new Set<number>()
  for (const lauf of laeufe) {
    let seite = 1
    let gesamt = 0
    /* TMDB gibt höchstens 500 Seiten heraus; darüber antwortet es mit Fehler. */
    for (; seite <= 500; seite++) {
      const daten = await holeSeite(lauf.basis, seite)
      if (!daten?.results?.length) break
      for (const e of daten.results) if (e.id) ids.add(e.id)
      gesamt = daten.total_pages ?? seite
      if (seite >= gesamt) break
    }
    melde(`  ${lauf.was}: ${seite} Seite(n)`)
  }
  return [...ids]
}
