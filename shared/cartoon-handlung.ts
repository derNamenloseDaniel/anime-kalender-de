import type { Title } from './types.ts'

/**
 * Cartoons tragen ihre Handlung im Titel; sie stammt aus TMDB, die Quelle ist die Seite des Titels dort.
 * Ohne `tmdbId` gibt es keine Quelle — nie eine Startseite oder einen geratenen Anbieter (24.11.2026, The Mighty Nein).
 */
export function cartoonHandlung(t: Pick<Title, 'synopsis' | 'tmdbId'> & { format?: Title['format'] }): { de: string; deSource?: { name: string; url: string } } | undefined {
  if (!t.synopsis) return undefined
  return { de: t.synopsis, ...(t.tmdbId ? { deSource: { name: 'themoviedb.org', url: `https://www.themoviedb.org/${t.format === 'MOVIE' ? 'movie' : 'tv'}/${t.tmdbId}` } } : {}) }
}
