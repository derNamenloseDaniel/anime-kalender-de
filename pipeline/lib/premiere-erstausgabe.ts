import type { Release, Title } from '../../shared/types.ts'

/**
 * Kino und TV behaupten keine Premiere der Fassung: der Kinostart trägt bei Wiederaufführung das Banner „Wiederaufführung"
 * (`KinoBanner`), TV-Termine tragen Premiere/Wiederholung je Folge (`shared/tv-signale.ts`); `note` wird nicht ausgeliefert.
 */
export const OHNE_PREMIERE_BEHAUPTUNG = new Set(['kino', 'tv'])

/** Ein Termin, der als Start der deutschen Fassung auftritt, obwohl aniSearch die deutsche Erstausgabe Jahre früher führt. */
export interface PremiereTreffer {
  slug: string
  name: string
  platform: string
  titleId: number
  termin: string
  erstausgabe: string
  publisher?: string
}

export interface PremiereMessung {
  /** Termine, auf die die Regel überhaupt zutreffen kann (Titel mit belegter Synchro-Erstausgabe, kein Kino/TV/Disc, kein Katalogtag). */
  geprueft: number
  treffer: PremiereTreffer[]
}

/** Ab so vielen Jahren zwischen deutscher Erstausgabe und „Premiere“ ist der Termin kein Start der Fassung mehr. */
export const PREMIERE_ABSTAND_JAHRE = 2

/**
 * DD-11 des Daten-Detektivs (SAO-Fehlerklasse, 08.10.2026: 13 Disney+-Katalogaufnahmen ohne `dateMeaning` hießen „Premiere“, die
 * deutsche Fassung lief laut aniSearch seit 2003–2023): ein Termin ohne `dateMeaning: available-from`, ohne `herkunft` und ohne `note`,
 * dessen Titel eine deutsche Erstausgabe mit Synchro-Marke führt, die mindestens zwei Jahre vor dem Termin begann.
 */
export function premiereGegenErstausgabe(titles: readonly Title[], releases: readonly Release[]): PremiereMessung {
  const titel = new Map(titles.map((t) => [t.id, t]))
  const treffer: PremiereTreffer[] = []
  let geprueft = 0
  for (const r of releases) {
    const t = titel.get(r.titleId)
    const von = t?.deErstausgabe?.von ?? t?.deErstausgabe?.zeitraum?.match(/\d{4}/)?.[0]
    if (!von || r.dateMeaning === 'available-from' || r.releaseType === 'disc' || OHNE_PREMIERE_BEHAUPTUNG.has(r.platform) || !t?.deErstausgabe?.synchro) continue
    geprueft++
    const jahrRelease = Number(r.schedule.firstEpisodeDate.slice(0, 4)), jahrErst = Number(von.slice(0, 4))
    if (jahrRelease - jahrErst >= PREMIERE_ABSTAND_JAHRE && !r.herkunft && !r.note)
      treffer.push({ slug: r.slug, name: r.name, platform: r.platform, titleId: r.titleId, termin: r.schedule.firstEpisodeDate, erstausgabe: von, publisher: t.deErstausgabe?.publisher })
  }
  return { geprueft, treffer }
}
