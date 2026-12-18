import type { NewsEintrag, Release } from '../../shared/types.ts'

/** Eine Meldung, deren Release-Slug im ausgelieferten Bestand nicht (mehr) vorkommt. */
export interface NewsVerweisTreffer {
  titelId: number
  titel: string
  art: string
  release: string
}

/**
 * Welche Meldungen zeigen auf ein Release, das es nicht gibt (DD-17 des Daten-Detektivs, 08.10.2026: bei „86“ war eine Meldung
 * fälschlich „zurückgezogen“, der Termin blieb; eine Meldung ohne ihr Release verliert den Beleg-Link und den Termin-Verlauf).
 * Ausgenommen sind abgelöste (`ersetzt`) und zurückgezogene Meldungen: sie bleiben als Verlauf mit dem alten Slug stehen
 * (`lib/news-verlauf.ts`), das ist Absicht und kein Verweis ins Leere.
 */
export function meldungenOhneRelease(news: readonly NewsEintrag[], releases: readonly Release[]): NewsVerweisTreffer[] {
  const slugs = new Set(releases.map((r) => r.slug))
  const treffer: NewsVerweisTreffer[] = []
  for (const e of news) {
    for (const m of e.meldungen) {
      if (!m.release || slugs.has(m.release) || m.ersetzt || m.zurueckgezogen) continue
      treffer.push({ titelId: e.titelId, titel: e.titel, art: m.art, release: m.release })
    }
  }
  return treffer
}
