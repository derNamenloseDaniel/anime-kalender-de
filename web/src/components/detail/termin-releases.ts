import { useMemo } from 'react'
import type { Release, Title } from '@shared/types.ts'
import { tvAngabe } from '../../lib/tv-angabe.ts'

/**
 * Die Termine, die als Pille mit Sender oder Anbieter stehen können — ohne Kino (hat seinen
 * Banner) und ohne Discs.
 *
 * Ein Fernsehtermin, der vorbei ist, ist kein Weg zur Folge: „niemand kann in die vergangenheit
 * reisen und dort die folge gucken". Eine TV-Pille steht deshalb nur, solange eine Sendung läuft
 * oder eine kommt. `uhr` („HH:MM", Uhr des Panels) lässt die Pille zum Programmende verschwinden; die Liste ist nur neu, wenn sich ihr
 * Inhalt ändert, sonst rechnete jede Minute alles neu, was an ihr hängt.
 */
export function useTerminReleases(releases: Release[], title: Title | undefined, kinoSlug: string | undefined, today: string, uhr: string): Release[] {
  const tvOffen = useMemo(
    () => releases.flatMap((r) => (r.platform === 'tv' && (!title || tvAngabe(r, title, releases, today, uhr)) ? [r.slug] : [])).join('|'),
    [releases, title, today, uhr],
  )
  return useMemo(
    () =>
      releases.filter(
        (r) =>
          r.releaseType !== 'disc' &&
          r.slug !== kinoSlug &&
          (r.platform !== 'tv' || tvOffen.split('|').includes(r.slug)),
      ),
    [releases, kinoSlug, tvOffen],
  )
}
