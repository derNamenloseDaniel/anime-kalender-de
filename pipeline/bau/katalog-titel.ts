import { slugify } from '../lib/util.ts'
import type { Title } from '../../shared/types.ts'
import type { KatalogEintrag } from '../lib/anilist.ts'
import { spaetesterTag } from '../lib/start-tag.ts'

/**
 * Ein Titel aus dem AniList-Katalog ist ein vollwertiger Titel — er trägt dieselben Felder, nur aus einer anderen Quelle.
 * `low` ist richtig: Der Katalog belegt nur, dass es den Anime gibt, nicht seine Synchro.
 */
export function titelAusKatalogEintrag(e: KatalogEintrag): Title {
  const anzeige = e.t[1] ?? e.latein ?? e.t[0] ?? String(e.id)
  return {
    id: e.id,
    slug: `${slugify(anzeige)}-${e.id}`,
    keywords: [],
    dubConfidence: 'low' as const,
    titleRomaji: e.t[0] ?? undefined,
    titleEn: e.t[1] ?? e.latein ?? undefined,
    titleNative: e.t[2] ?? undefined,
    format: e.format ?? undefined,
    jpYear: e.jahr ?? undefined,
    episodes: e.folgen ?? undefined,
    genres: e.genres?.length ? [...e.genres] : [],
    coverImage: e.cover ? `https://s4.anilist.co/file/anilistcdn/media/anime/cover/${e.cover}` : undefined,
    streams: [],
  }
}

/** „JJJJ-MM-TT“; kürzer kennt der Katalog nur Monat oder Jahr. Wie `titleFromMedia`: `jpStartTag` nur auf den Tag genau. */
const TAG_LAENGE = 10

/**
 * Legt den Katalogeintrag als Titel des Hauptbestands an, samt MAL-Kennung und japanischem Start: für die Anzeige so genau, wie der Katalog ihn kennt,
 * für den Bau aufgefüllt wie bei abgerufenen Titeln (`isoDate`), sonst wechselte der Titel mit dem nächsten Abruf die Seite des Toggles.
 * So steht er da, bis der nächste `data:fetch` den vollen AniList-Eintrag holt; wer hereinkommt, entscheidet der Aufrufer.
 */
export function legeKatalogTitelAn(ziel: { titles: Map<number, Title>; jpStart: Map<number, string>; jpStartAnzeige: Map<number, string> }, e: KatalogEintrag, felder: Partial<Title> = {}): void {
  ziel.titles.set(e.id, { ...titelAusKatalogEintrag(e), jpStartTag: e.start?.length === TAG_LAENGE ? e.start : undefined, ...felder, ...(e.mal ? { malId: e.mal } : {}) })
  if (!e.start) return
  ziel.jpStart.set(e.id, spaetesterTag(e.start))
  ziel.jpStartAnzeige.set(e.id, e.start)
}
