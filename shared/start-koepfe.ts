import type { EmpfehlungsDatei } from './empfehlung-pool.ts'
import { einstiegeOhneEcchi, mosaikIds, MOSAIK_COVER } from './entdecken-mosaik.ts'
import { newsFenster } from './news-fenster.ts'
import type { NewsErst } from './news-teil.ts'
import type { NewsEintrag, Release, Title } from './types.ts'

/**
 * **Kopfdateien von „News“ und „Entdecken“** (`news-kopf.json`, `entdecken-kopf.json`; 26.12.2026): was die Ansicht beim Öffnen aus dem vollen Datensatz liest.
 * Vorher warteten beide auf Kern, Releases und Termine (zusammen rund 505 KB), „Entdecken“ danach noch auf `titles.json` (878 KB). Der Seitenbau schneidet sie aus
 * den ausgelieferten Dateien (`pipeline/lib/start-koepfe.ts`). Sie hängen an keinem Tag; nur die Meldungen reichen bis `NEWS_TAGE` vor den Stand der Daten zurück.
 */
export const START_KOEPFE = { news: 'news-kopf', entdecken: 'entdecken-kopf' } as const

export type KopfAnsicht = keyof typeof START_KOEPFE

/** Ein Ausschnitt des Datensatzes. */
export interface StartKopf {
  titles: Title[]
  releases: Release[]
  /** Nur „News“: was die Seite beim Öffnen zeigt (`newsFenster`). */
  news?: NewsEintrag[]
  /** Nur „News“: gesetzt, wenn die übrigen Meldungen und das Kino in `news-rest.json` stehen. */
  erst?: NewsErst
}

/** Ein Titel, von dem nur das Cover zählt. Die Listen stehen leer dabei: Die App rechnet im Hintergrund über jeden Titel ihres Datensatzes. */
const nurCover = (id: number, coverImage: string | undefined): Title => ({ id, slug: String(id), genres: [], keywords: [], streams: [], dubConfidence: 'low', coverImage })

/** Ein Kino-Release ohne seine Belege: Das Karussell liest Start und letzten Spieltag. */
const nurSpielzeit = ({ slug, titleId, name, year, platform, releaseType, schedule, cinemaUntil, sprache }: Release): Release => ({ slug, titleId, name, year, platform, releaseType, sources: [], schedule, cinemaUntil, sprache })

/** Ein Titel für das Karussell: Cover und Name, dazu die Genres (Ecchi ist ausgeblendet). */
const nurKarte = ({ id, slug, coverImage, titleDe, namensZusatz, titleEn, titleRomaji, genres }: Title): Title => ({ ...nurCover(id, coverImage), slug, titleDe, namensZusatz, titleEn, titleRomaji, genres })

/**
 * Von den Belegen nur, was Text und Link brauchen; Bild und Prüfdaten zeigt erst der Quellen-Dialog, sie kommen mit `news.json` (gemessen am 27.12.2026: ein
 * Sechstel der Datei, die vor der Seite ankommen muss).
 */
const ohneArchiv = (e: NewsEintrag): NewsEintrag => ({
  ...e,
  meldungen: e.meldungen.map((m) => (m.belege ? { ...m, belege: m.belege.map(({ url, name, veroeffentlichtAm, tagOffen }) => ({ url, name, veroeffentlichtAm, ...(tagOffen ? { tagOffen } : {}) })) } : m)),
})

/**
 * „News“, noch ungeteilt (der Seitenbau trennt danach den Anfang ab, `pipeline/lib/news-kopf-teilen.ts`): die Meldungen, mit denen die Seite öffnet, die Kinofilme des Karussells mit ihren Kino-Releases und die Ecchi-Titel mit einer Meldung (ihre Meldungen
 * sind ausgeblendet, `ohneAusgeblendete`). Alle Kino-Releases, nicht nur die laufenden: Welcher Film heute läuft, rechnet die Ansicht (`kinoFilme`).
 */
export function baueNewsKopf(kern: Title[], releases: Release[], news: NewsEintrag[], meta: { generatedAt: string }): StartKopf {
  const kino = releases.filter((r) => r.platform === 'kino')
  const imKino = new Set(kino.map((r) => r.titleId))
  const fenster = newsFenster(news, meta.generatedAt.slice(0, 10))
  const gemeldet = new Set(fenster.map((n) => n.titelId))
  const titles = kern.filter((t) => imKino.has(t.id) || (gemeldet.has(t.id) && t.genres.includes('Ecchi')))
  return { titles: titles.map(nurKarte), releases: kino.map(nurSpielzeit), news: fenster.map(ohneArchiv) }
}

/** „Entdecken“: die Cover des Mosaiks hinter der Einleitung (ohne Ecchi), in dessen Reihenfolge. Der Kern geht vor, wie in `loadAllTitles`. */
export function baueEntdeckenKopf(kern: Title[], titles: Title[], pool: EmpfehlungsDatei): StartKopf {
  const imKern = new Map(kern.map((t) => [t.id, t]))
  const alle = new Map(titles.map((t) => [t.id, t]))
  const ids = mosaikIds(einstiegeOhneEcchi(pool).einstiege, MOSAIK_COVER)
  return { titles: ids.map((id) => nurCover(id, alle.has(id) ? { ...alle.get(id), ...imKern.get(id) }.coverImage : undefined)), releases: [] }
}
