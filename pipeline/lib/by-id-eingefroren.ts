import { type AniListMedia } from './anilist.ts'
import { readJson } from './util.ts'

/**
 * AniList-Medien, die AniList nicht mehr liefert (404) und die nur noch im Abruf-Cache `data/cache/anilist-by-id.json` standen: Transformers The Movie
 * (2265) und Transformers Generation 1 (2268). Beide gehören über aniSearch (Deutsch vertont) in den Hauptbestand; ohne Cache-Eintrag fielen sie aus dem
 * Datensatz (Verlustriegel, Bau der Oracle-VM am 29.11.2026). Eingefroren wie die Katalog-Stammdaten (`katalog-eingefroren.ts`), aber als volles Medium,
 * weil `baueTitel` aus dem Medium baut.
 */
export const BY_ID_EINGEFROREN_DATEI = 'data/stammdaten/anilist-by-id-eingefroren.json'

export interface EingefrorenesMedium {
  eingefrorenAm: string
  quelle: string
  /** AniList-Kennung (als Text) → Medium, genau wie in `anilist-by-id.json`. */
  eintraege: Record<string, AniListMedia>
}

export function ladeByIdEingefroren(): Record<string, AniListMedia> {
  return readJson<Partial<EingefrorenesMedium>>(BY_ID_EINGEFROREN_DATEI, {}).eintraege ?? {}
}

/** Der Cache gewinnt (ein Abruf ist frischer); die eingefrorenen Medien füllen nur, was im Cache fehlt. */
export function mischeById(cache: Record<string, AniListMedia>, eingefroren: Record<string, AniListMedia>): Record<string, AniListMedia> {
  return { ...eingefroren, ...cache }
}

/** Der by-id-Bestand für den Bau: Cache plus eingefrorene Medien. */
export function ladeByIdMitEingefrorenen(cache: Record<string, AniListMedia>): Record<string, AniListMedia> {
  return mischeById(cache, ladeByIdEingefroren())
}
