import type { Release, Title } from '../../shared/types.ts'

/** Ein Termin, der mehr Folgen nennt, als sein Titel hat (ohne erklärten Teilbereich). */
export interface ReleaseFolgenTreffer {
  slug: string
  name: string
  platform: string
  titleId: number
  /** Folgenzahl des Termins. */
  folgen: number
  /** Folgenzahl des Titels. */
  titelFolgen: number
  /** `episodeCountAssumed`: die Zahl des Termins ist angenommen, nicht belegt. */
  angenommen: boolean
  herkunft?: string
}

export interface ReleaseFolgenMessung {
  /** Termine, auf die die Regel zutreffen kann (Titel mit Folgenzahl, Termin mit Folgenzahl, keine Disc). */
  geprueft: number
  treffer: ReleaseFolgenTreffer[]
}

/**
 * DD-02 des Daten-Detektivs (08.10.2026: 86 bei ADN nannte 23 Folgen auf dem 11-Folgen-Titel; Wolf’s Rain 30/26, Clannad 25/23, Sankarea 13/12):
 * ein Termin mit `episodeCount` über den `episodes` seines Titels. Discs zählen nicht (eine Box trägt mehrere Staffeln), und ein Termin mit
 * `firstEpisodeNumber` nennt einen Teilbereich einer längeren Serie, keine Gesamtzahl.
 */
export function releaseFolgenUeberTitel(titles: readonly Title[], releases: readonly Release[]): ReleaseFolgenMessung {
  const titel = new Map(titles.map((t) => [t.id, t]))
  const treffer: ReleaseFolgenTreffer[] = []
  let geprueft = 0
  for (const r of releases) {
    const t = titel.get(r.titleId)
    const n = r.schedule.episodeCount
    if (!t?.episodes || !n || r.releaseType === 'disc') continue
    geprueft++
    if (n > t.episodes && !r.schedule.firstEpisodeNumber)
      treffer.push({ slug: r.slug, name: r.name, platform: r.platform, titleId: r.titleId, folgen: n, titelFolgen: t.episodes, angenommen: !!r.schedule.episodeCountAssumed, herkunft: r.herkunft })
  }
  return { geprueft, treffer }
}

/** Die Ratsche: bekannte Funde (Schlüssel = Termin-Slug, Wert = Grund) dürfen bleiben, jeder neue Fund ist rot, ein verschwundener wird gemeldet. */
export function ratsche(treffer: readonly ReleaseFolgenTreffer[], bekannt: Readonly<Record<string, string>>): { neu: ReleaseFolgenTreffer[]; veraltet: string[] } {
  const gefunden = new Set(treffer.map((t) => t.slug))
  return { neu: treffer.filter((t) => !(t.slug in bekannt)), veraltet: Object.keys(bekannt).filter((s) => !gefunden.has(s)) }
}
