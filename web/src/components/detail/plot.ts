import { type Synopsis } from '../../lib/data.ts'
import { type FranchiseMember, type Title } from '@shared/types.ts'
import { erscheintErst } from '@shared/logic.ts'

/** Ist der Titel gestartet? Ein laufender Titel (Start vorbei, Ende offen) ist erschienen. */
export const titelGestartet = (t: Pick<Title, 'jpStart' | 'jpStatus' | 'jpYear'>, today: string): boolean => !erscheintErst(t, today)

/**
 * **Ein Satz wie „Sequel to Tokyo Revengers: Tenjiku-hen." ist keine Handlung** (Daniel, 04.10.2026, an Tokyo Revengers S3: „wo ist die
 * Beschreibung?"). AniList führt für neue Staffeln oft nur diese Zeile; die Reihe hat dann eine richtige, oft deutsche. Unter dieser Länge
 * (Zeichen) gilt ein englischer Text als Platzhalter und weicht dem Text des Vorgängers — mit Hinweis, von welchem Teil er stammt.
 */
const KURZ = 100
export const aussagekraeftig = (s: Synopsis | undefined): s is Synopsis => Boolean(s?.de || (s?.en && s.en.trim().length >= KURZ))

/**
 * Cartoons tragen ihre Handlung im Titel; sie stammt aus TMDB, die Quelle ist die Seite des Titels dort.
 * Ohne `tmdbId` gibt es keine Quelle — nie eine Startseite oder einen geratenen Anbieter (24.11.2026, The Mighty Nein).
 */
export function cartoonHandlung(t: Pick<Title, 'synopsis' | 'tmdbId'> & { format?: Title['format'] }): Synopsis | undefined {
  if (!t.synopsis) return undefined
  return { de: t.synopsis, ...(t.tmdbId ? { deSource: { name: 'themoviedb.org', url: `https://www.themoviedb.org/${t.format === 'MOVIE' ? 'movie' : 'tv'}/${t.tmdbId}` } } : {}) }
}

export function plotVon({ synopsis, anilistId, ersatz, erschienen }: {
  synopsis: Synopsis | undefined
  /** Ist der Titel schon erschienen? Dann heißt der Hinweis nicht „Noch nicht erschienen". */
  erschienen?: boolean
  anilistId: number | undefined
  ersatz: { plot: Synopsis; von: FranchiseMember; } | undefined
}) {
  const plot = (() => {
    if (synopsis?.de) {
      return {
        text: synopsis.de,
        fallback: false,
        quelle: synopsis.deSource,
        eigen: synopsis.eigen,
        satz: synopsis.satz,
      }
    }
    if (synopsis?.en && !(synopsis.en.trim().length < KURZ && ersatz && aussagekraeftig(ersatz.plot))) {
      // Die englische Fassung kommt immer von AniList — dort steht auch der Titel.
      return {
        text: synopsis.en,
        fallback: true,
        quelle: { name: 'anilist.co', url: anilistId ? `https://anilist.co/anime/${anilistId}` : 'https://anilist.co/' },
        satz: synopsis.satz,
      }
    }
    if (!ersatz) return undefined
    // Der Ersatz aus der Reihe — mit Hinweis, von welchem Teil er stammt.
    return {
      text: ersatz.plot.de ?? ersatz.plot.en!,
      fallback: !ersatz.plot.de,
      vonTeil: ersatz.von,
      erschienen,
      eigen: ersatz.plot.de ? ersatz.plot.eigen : undefined,
      satz: ersatz.plot.satz,
      quelle: ersatz.plot.de
        ? ersatz.plot.deSource
        : { name: 'anilist.co', url: ersatz.von.al ? `https://anilist.co/anime/${ersatz.von.al}` : 'https://anilist.co/' },
    }
  })()
  return { plot }
}

/**
 * Was die Karte „Handlung“ zeigt: mit Satz den Satz, den Volltext erst nach dem Klick (kein „…“, keine Vorschau daneben);
 * ohne Satz die Vorschau mit `vorschau` Zeichen wie bisher. `aufklappbar` = es gibt mehr zu lesen als gerade steht.
 */
export function handlungAnzeige(plot: { text: string; satz?: string }, offen: boolean, vorschau: number): { text: string; aufklappbar: boolean; volltext: boolean } {
  const satz = plot.satz?.trim()
  if (satz) return offen ? { text: plot.text, aufklappbar: true, volltext: true } : { text: satz, aufklappbar: plot.text.trim() !== satz, volltext: false }
  const aufklappbar = plot.text.length > vorschau
  return { text: offen || !aufklappbar ? plot.text : `${plot.text.slice(0, vorschau).trimEnd()} …`, aufklappbar, volltext: offen || !aufklappbar }
}

/**
 * Die aniSearch-Adresse mit Slug für den Link des Titels, nur aus **dessen eigener** Beschreibung. Eine aus der Reihe geliehene
 * (`vonTeil`) trägt die Adresse des anderen Teils; sie bleibt Quellenangabe dieses Textes, nie der Link des Titels (Gachiakuta S2, 10.10.2026).
 */
export function eigenerAsZiel(plot: { vonTeil?: unknown; quelle?: { url: string } } | undefined, asUrl: string | undefined): string | undefined {
  const eigen = plot && !plot.vonTeil && plot.quelle?.url.includes('anisearch.de/anime/')
  return eigen ? plot.quelle!.url : asUrl
}
