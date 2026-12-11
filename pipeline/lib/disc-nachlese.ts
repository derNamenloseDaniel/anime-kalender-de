/**
 * **Nachlese für Disc-Termine ohne Cache-Eintrag** (24.11.2026, Nebenbefund zu PR 4854).
 *
 * `baueWarteschlange` läuft über Titel der ID-Brücke mit Eintrag in `anisearch.json`; Katalogtitel (`10.000.000 + aniSearch-Kennung`)
 * haben keinen, ihre Titelseite wurde einmal archiviert und nie wieder gelesen, obwohl ihr Disc-Termin in der Zukunft liegt.
 * Ohne Eintrag fehlt auch das Alter der Lesung: Diese Titel kommen bei jedem Lauf dran (wenige Seiten, Stand 24.11.2026: 3).
 */
import { ANISEARCH_AB, type Auftrag } from './anisearch-archiv-vorrang.ts'

export interface Nachlese {
  /** Seiten, die der Lauf zusätzlich liest; `titelIds` füllt den Cache-Eintrag (gesetzt, wenn der Titel einen hat, aber nicht in der ID-Brücke steht). */
  auftraege: Auftrag[]
  /** Titel mit Disc-Termin, die weder Brücke noch lesbare Kennung haben: der Termin wird nie neu gelesen. */
  ohneQuelle: number[]
}

/**
 * Titel mit Cache-Eintrag **und** Brücke übernimmt `baueWarteschlange`. Fehlt die Brücke (Titel 174188 und 199112: Eintrag mit eigener `anisearchId`,
 * aber nicht in `anime-ids.json`), fiele der Titel sonst durch beide Netze und seine Seite bliebe ungelesen (11.12.2026: 61 Tage, Bestand rot).
 * Dann zählt die Kennung im Cache-Eintrag selbst.
 */
export function discNachlese(
  discTitel: Set<number>,
  cache: Record<string, { anisearchId?: number; fetchedAt?: string } | undefined>,
  bruecke: Record<number, number>,
): Nachlese {
  const auftraege: Auftrag[] = []
  const ohneQuelle: number[] = []
  for (const id of [...discTitel].sort((a, b) => a - b)) {
    const eintrag = cache[id]
    if (eintrag && bruecke[id]) continue
    const asId = id >= ANISEARCH_AB ? id - ANISEARCH_AB : (bruecke[id] ?? eintrag?.anisearchId)
    if (asId) auftraege.push({ asId, titelIds: eintrag ? [id] : [] })
    else ohneQuelle.push(id)
  }
  return { auftraege, ohneQuelle }
}
