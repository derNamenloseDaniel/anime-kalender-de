/**
 * **AniList löst eine angenommene Folgenzahl ab** (Daniel, 20.12.2026: „die infos existieren“).
 *
 * Ein Handeintrag mit `episodeCountAssumed` bekam die „≈“ zu einer Zeit, als AniList noch keine Zahl führte (Tank Chair, Blue Box S2,
 * Ranma ½ S3). `ergaenzeFolgenzahl` (`bau/05-releases.ts`) fragt AniList nur, wo der Eintrag noch keine Zahl trägt, und
 * `hebeAnnahmeAuf` (`folgenzahl-belegt.ts`) nur bei einer beobachteten letzten Folge: später nachgetragen wurde die Zahl nie.
 *
 * Dieselben Bedingungen wie beim Ergänzen: AniLists `episodes` zählt nur, wenn der Titel zeitlich zum Release passt (`jpYear` höchstens ein Jahr daneben),
 * und hier zusätzlich nur, wenn die Zahl genau das deckt, was der Release führt (erste Folge + Zahl − 1). Sonst bleibt „≈“ und die Abweichung ist sichtbar
 * (zwei Cours unter einer Kennung, eine Staffel mit anderer Zählung).
 */
import type { Release, Title } from '../../shared/types.ts'
import { log } from './util.ts'

export interface AnilistLoesung {
  slug: string
  episodes: number
}

/** Letzte Folgennummer, die der Release laut `firstEpisodeNumber` und `episodeCount` abdeckt. */
const letzteNummer = (r: Release): number => (r.schedule.firstEpisodeNumber ?? 1) + r.schedule.episodeCount! - 1

/** Nimmt `episodeCountAssumed` (und `episodeCountSource`) weg, wo AniList die passende Gesamtzahl führt; verändert die Releases und liefert die gelösten. */
export function hebeAnnahmeDurchAnilist(releases: Release[], titles: ReadonlyMap<number, Title>): AnilistLoesung[] {
  const geloest: AnilistLoesung[] = []
  for (const r of releases) {
    const s = r.schedule
    if (!s.episodeCountAssumed || s.episodeCountNurGesichtet || !s.episodeCount || !s.firstEpisodeDate) continue
    const t = titles.get(r.titleId)
    if (!t?.jpYear || Math.abs(t.jpYear - Number(s.firstEpisodeDate.slice(0, 4))) > 1) continue
    if (t.episodes !== letzteNummer(r)) continue
    delete s.episodeCountAssumed
    delete s.episodeCountSource
    geloest.push({ slug: r.slug, episodes: t.episodes })
  }
  return geloest
}

/** Bau-Schritt: löst ab und nennt im Protokoll, welche Folgenzahlen dadurch nicht mehr angenommen sind. */
export function hebeFolgenzahlDurchAnilistAuf(releases: Release[], titles: ReadonlyMap<number, Title>): void {
  const geloest = hebeAnnahmeDurchAnilist(releases, titles)
  if (geloest.length) log(`${geloest.length} Folgenzahl(en) nicht mehr angenommen (AniList führt die Zahl): ${geloest.map((g) => `${g.slug}=${g.episodes}`).join(', ')}`)
}
