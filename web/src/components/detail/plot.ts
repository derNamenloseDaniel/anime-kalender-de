import type { Synopsis } from '../../lib/data.ts'
import type { Title } from '@shared/types.ts'

/** Der Inhalt der Karte „Handlung“: unser Satz samt den Quellen seiner Fakten; ohne `satz` steht dort der Hinweis. */
export interface Plot {
  satz?: string
  quelle?: { name: string; url: string }
  eigen?: Synopsis['eigen']
}

/**
 * **Nur unser Satz, nie ein fremder oder langer Text** (Daniel, 26.12.2026): Der Satz gehört zu genau diesem Titel. Fehlt er, sagt die Karte das;
 * der Text eines anderen Teils springt nicht ein.
 *
 * `synopsis`: `undefined` = noch nicht da oder nicht ladbar (keine Karte, wir wissen es nicht), `null` = geladen, ohne Eintrag.
 * Ein Katalogtitel ohne deutsche Synchro (`ohneSynchro`) und ohne Eintrag bekommt keine Karte: Zu ihm sammeln wir nichts, der Hinweis verspräche es.
 */
export function plotVon(synopsis: Synopsis | null | undefined, title: Pick<Title, 'al' | 'ohneSynchro'>): Plot | undefined {
  if (synopsis === undefined || (synopsis === null && title.ohneSynchro)) return undefined
  const satz = synopsis?.satz?.trim()
  if (!synopsis || !satz) return {}
  /* Kannte die Quelle nur Englisch, war es AniList: dort steht auch der Titel. */
  const anilist = synopsis.nurEn && title.al ? { name: 'anilist.co', url: `https://anilist.co/anime/${title.al}` } : undefined
  return { satz, quelle: synopsis.deSource ?? anilist, eigen: synopsis.eigen }
}

/** Die aniSearch-Adresse mit Slug für den Link des Titels: die seiner Beschreibung, sonst `asUrl`; nie die eines anderen Teils (Gachiakuta S2, 10.10.2026). */
export function eigenerAsZiel(synopsis: Pick<Synopsis, 'deSource' | 'asUrl'> | null | undefined): string | undefined {
  const url = synopsis?.deSource?.url
  return url?.includes('anisearch.de/anime/') ? url : synopsis?.asUrl
}
