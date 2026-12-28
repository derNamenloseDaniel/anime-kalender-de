import { useMemo } from 'react'
import type { Title } from '@shared/types.ts'
import type { Synopsis } from '../../lib/data.ts'

/** Kauf, Leihe und kleine Abos eines westlichen Films kommen mit seiner Handlung (`pipeline/bau/film-wege.ts`): Für die Datenbank wären sie Ballast. */
export const mitFilmWegen = (title: Title | undefined, wege: Synopsis['wege']): Title | undefined =>
  title && wege?.length ? { ...title, watchLinks: [...(title.watchLinks ?? []), ...wege] } : title

/** `mitFilmWegen` als Hook: Ohne neue Wege bleibt es dasselbe Objekt, sonst rechnete das Panel bei jedem Durchlauf neu. */
export const useMitFilmWegen = (title: Title | undefined, synopsis: Synopsis | null | undefined): Title | undefined =>
  useMemo(() => mitFilmWegen(title, synopsis?.wege), [title, synopsis?.wege])
