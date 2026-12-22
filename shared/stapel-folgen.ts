import type { Release } from './types.ts'

/**
 * Ein Stapel mit genau einer Folge und belegter Folgennummer ist eine Folge, keine Staffel: der Termin trägt die Nummer statt „1 Folge“
 * (Horizonte Staffel 4 bei RTL+ stand als „Neu bei RTL+“ ohne Folge im Kalender, 21.11.2026). Ein Takt folgt daraus nicht.
 * Mehrere Folgen mit belegter Startnummer tragen den Bereich (`ersteFolge`, Aoashi 13–24).
 */
export function stapelFolgen(art: Release['releaseType'], s: NonNullable<Release['schedule']>): { episode?: number; episodeCount?: number; ersteFolge?: number } {
  if (art !== 'batch' || !s.episodeCount || !s.firstEpisodeNumber) return { episodeCount: s.episodeCount }
  return s.episodeCount === 1 ? { episode: s.firstEpisodeNumber } : { episodeCount: s.episodeCount, ersteFolge: s.firstEpisodeNumber }
}
