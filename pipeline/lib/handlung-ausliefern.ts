import type { SynopsisEintrag } from '../bau/13-1-anreichern.ts'

/**
 * **Was von der Handlung die Seite erreicht** (Daniel, 26.12.2026: „alle langtext handlungen von der webseite entfernen (im datenbestand behalten)“).
 *
 * `public/data/synopses/` ist der Bestand und behält die Texte der Quellen: Mangelliste, Bestandsprüfungen und die Prüfung gegen Abschreiben lesen sie dort.
 * `dist/data/synopses/` ist die Auslieferung; der Seitenbau (`ausgabe-kennung.ts`) lässt die Texte beim Übersetzen weg.
 */
export type HandlungAusgeliefert = Omit<SynopsisEintrag, 'de' | 'en' | 'satzReihe'> & { nurEn?: true }

/** Unser Satz zu genau diesem Titel. Beschreibt er nur die Reihe (`umfang: reihe`), gibt es für den Titel keinen. */
export const handlungsSatz = (e: Pick<SynopsisEintrag, 'satz' | 'satzReihe'> | undefined): string | undefined => (e?.satzReihe ? undefined : e?.satz)

/** Ein Eintrag ohne die Texte der Quellen. `nurEn` merkt sich, dass AniList die einzige Beschreibung führt: Die Quellenangabe hinter unserem Satz braucht es. */
export function fuerAuslieferung(e: SynopsisEintrag): HandlungAusgeliefert {
  const { de, en, satz: _satz, satzReihe: _reihe, ...rest } = e
  const satz = handlungsSatz(e)
  return { ...rest, ...(satz && { satz }), ...(en && !de && { nurEn: true as const }) }
}
