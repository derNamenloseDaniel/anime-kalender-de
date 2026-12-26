import type { EmpfehlungsDatei } from './empfehlung-pool.ts'
import { einstiegeOhneEcchi, mosaikIds, MOSAIK_COVER } from './entdecken-mosaik.ts'
import type { NewsEintrag, Release, Title } from './types.ts'

/**
 * **Kopfdateien von „News“ und „Entdecken“** (`news-kopf.json`, `entdecken-kopf.json`; 26.12.2026): was die Ansicht beim Öffnen aus dem vollen Datensatz liest.
 * Vorher warteten beide auf Kern, Releases und Termine (zusammen rund 505 KB), „Entdecken“ danach noch auf `titles.json` (878 KB). Der Seitenbau schneidet sie aus
 * den ausgelieferten Dateien (`pipeline/lib/start-koepfe.ts`); sie hängen an keinem Tag.
 */
export const START_KOEPFE = { news: 'news-kopf', entdecken: 'entdecken-kopf' } as const

export type KopfAnsicht = keyof typeof START_KOEPFE

/** Ein Ausschnitt des Datensatzes. */
export interface StartKopf {
  titles: Title[]
  releases: Release[]
}

/**
 * „News“: die Kinofilme des Karussells mit ihren Kino-Releases und die Ecchi-Titel mit einer Meldung (ihre Meldungen sind ausgeblendet, `ohneAusgeblendete`).
 * Alle Kino-Releases, nicht nur die laufenden: Welcher Film heute läuft, rechnet die Ansicht (`kinoFilme`).
 */
export function baueNewsKopf(kern: Title[], releases: Release[], news: Pick<NewsEintrag, 'titelId'>[]): StartKopf {
  const kino = releases.filter((r) => r.platform === 'kino')
  const imKino = new Set(kino.map((r) => r.titleId))
  const gemeldet = new Set(news.map((n) => n.titelId))
  return { titles: kern.filter((t) => imKino.has(t.id) || (gemeldet.has(t.id) && t.genres.includes('Ecchi'))), releases: kino }
}

/** Ein Titel, von dem nur das Cover zählt. Die Listen stehen leer dabei: Die App rechnet im Hintergrund über jeden Titel ihres Datensatzes. */
const nurCover = (id: number, coverImage: string | undefined): Title => ({ id, slug: String(id), genres: [], keywords: [], streams: [], dubConfidence: 'low', coverImage })

/** „Entdecken“: die Cover des Mosaiks hinter der Einleitung (ohne Ecchi), in dessen Reihenfolge. Der Kern geht vor, wie in `loadAllTitles`. */
export function baueEntdeckenKopf(kern: Title[], titles: Title[], pool: EmpfehlungsDatei): StartKopf {
  const imKern = new Map(kern.map((t) => [t.id, t]))
  const alle = new Map(titles.map((t) => [t.id, t]))
  const ids = mosaikIds(einstiegeOhneEcchi(pool).einstiege, MOSAIK_COVER)
  return { titles: ids.map((id) => nurCover(id, alle.has(id) ? { ...alle.get(id), ...imKern.get(id) }.coverImage : undefined)), releases: [] }
}
