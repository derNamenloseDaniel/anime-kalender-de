import type { Release, Title } from '../../shared/types.ts'

/** Anbieter mit eigenem Weg im Titel (`streams`); Kino, TV und Disc haben ihren Weg am Termin oder gar keinen. */
export const STREAM_PLATTFORMEN: ReadonlySet<string> = new Set(['crunchyroll', 'netflix', 'primevideo', 'disneyplus', 'adn', 'aniverse', 'wow', 'joyn', 'rtlplus', 'youtube'])

/** Ein vergangener Termin bei einem Anbieter, zu dem der Titel keinen Weg hat und der Termin keine eigene Adresse. */
export interface TerminOhneWegTreffer {
  slug: string
  name: string
  platform: string
  titleId: number
  termin: string
  /** Tag, an dem der Weg zu diesem Anbieter entfernt wurde (`entfernteStreams`), falls bekannt. */
  entferntAm?: string
}

export interface TerminOhneWegMessung {
  /** Vergangene, nicht widerlegte Streaming-Termine mit bekanntem Titel (ohne ausgenommene Aniverse-Kanal-Termine). */
  geprueft: number
  treffer: TerminOhneWegTreffer[]
}

/**
 * DD-19 des Daten-Detektivs: Ein Termin bei Anbieter P ist vergangen, der Titel hat aber keinen Weg zu P und der Termin keine `platformUrl`;
 * das Panel nennt den Anbieter ohne Link. Ausgenommen: widerlegte und künftige Termine sowie Aniverse-Kanal-Termine mit belegter deutscher
 * Fassung (`deErstausgabe.synchro` oder aniSearch-Marke `d`/`c`, nicht `p`; Trinity Seven, Cross Ange 11.12.2026): der Kanal hat keinen
 * eigenen Anbieter-Weg (quellen.md). `marke` liefert aniSearchs Dub-Kennzeichen des Titels (Detektiv: `anisearchMarke`).
 */
export function terminOhneWeg(
  titles: readonly Title[],
  releases: readonly Release[],
  heute: string,
  marke: (t: Title) => string | undefined,
): TerminOhneWegMessung {
  const titel = new Map(titles.map((t) => [t.id, t]))
  const treffer: TerminOhneWegTreffer[] = []
  let geprueft = 0
  for (const r of releases) {
    const t = titel.get(r.titleId)
    if (!t || !STREAM_PLATTFORMEN.has(r.platform) || r.widerlegt || r.schedule.firstEpisodeDate > heute) continue
    if (r.kanal?.toLowerCase() === 'aniverse' && (t.deErstausgabe?.synchro === true || ['d', 'c'].includes(marke(t) ?? ''))) continue
    geprueft++
    if (t.streams.some((s) => s.platform === r.platform) || r.platformUrl) continue
    treffer.push({ slug: r.slug, name: r.name, platform: r.platform, titleId: r.titleId, termin: r.schedule.firstEpisodeDate, entferntAm: t.entfernteStreams?.find((s) => s.platform === r.platform)?.entferntAm })
  }
  return { geprueft, treffer }
}
