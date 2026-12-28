/** Kulisse für die Prüfungen der geteilten Woche (`check-wochen-teilen.ts`, `check-wochen-start-grenze.ts`, `check-wochen-rest.ts`): eine erfundene Woche beliebiger Fülle. */
import { createHash } from 'node:crypto'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import type { WochenDatei } from '../../shared/wochen-datei.ts'

export const TAGE = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'] as const

/** Text, der sich wie echte Namen und Cover-Adressen kaum packen lässt; immer derselbe. */
const wirr = (saat: string, laenge: number): string => createHash('sha512').update(saat).digest('base64url').slice(0, laenge)

export const kulisseTitel = (id: number, mehr: Partial<Title> = {}): Title =>
  ({ id, slug: String(id), format: 'TV', genres: ['Action'], keywords: [wirr(`wort ${id}`, 40), wirr(`thema ${id}`, 40)], streams: [], dubConfidence: 'high', coverImage: `https://image.tmdb.org/t/p/w500/${wirr(`cover ${id}`, 27)}.jpg`, ...mehr }) as Title

export const kulisseRelease = (id: number, mehr: Partial<Release> = {}): Release =>
  ({ slug: `r-${id}`, titleId: id, name: `Titel ${wirr(`name ${id}`, 24)}`, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-02', firstEpisodeNumber: 1 }, ...mehr }) as Release

export const kulisseTermin = (r: Release, date: string, episode: number, mehr: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `${r.slug}@${date}#${episode}`, releaseSlug: r.slug, titleId: r.titleId, name: r.name, platform: r.platform, releaseType: r.releaseType, date, episode, time: '18:00', ...mehr }) as ReleaseEvent

/**
 * Eine Woche mit `jeTag` Titeln je Tag. Je drei Titel wechseln sich Streaming, Fernsehen und Handel ab; jeder vierte läuft zwei Tage später noch einmal
 * (dieselbe Kachel steht an zwei Tagen), und jeder Streaming-Titel hat eine Folge vor der Woche.
 */
export function wochenKulisse(jeTag: number): WochenDatei {
  const titles: Title[] = []
  const releases: Release[] = []
  const events: ReleaseEvent[] = []
  TAGE.forEach((tag, t) => {
    for (let i = 0; i < jeTag; i++) {
      const id = 900001 + t * 100 + i
      const art = i % 3
      const r = kulisseRelease(id, art === 1 ? { platform: 'tv' } : art === 2 ? { platform: 'disc', releaseType: 'disc' } : {})
      titles.push(kulisseTitel(id))
      releases.push(r)
      if (art === 0) events.push(kulisseTermin(r, '2026-12-14', 3))
      events.push(kulisseTermin(r, tag, 4))
      if (i % 4 === 0 && TAGE[t + 2]) events.push(kulisseTermin(r, TAGE[t + 2]!, 5))
    }
  })
  events.sort((a, b) => a.date.localeCompare(b.date))
  return { von: TAGE[0], bis: TAGE[6], titles, releases, events }
}
