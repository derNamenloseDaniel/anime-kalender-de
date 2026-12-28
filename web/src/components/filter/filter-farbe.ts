/** Farben des Filter-Knopfs, für Kalender und Datenbank: eigene Datei, sonst lädt die Datenbank Kopf und Datumswahl des Kalenders mit (5 KB, 28.12.2026). */

/**
 * Orange heißt nur „aktiv/geöffnet". Was eingestellt oder anzusteuern ist, trägt die Tönung der heutigen
 * Tagesspalte samt Rand in Akzent-Text — der Rand trägt die Abgrenzung, weil die Fläche kaum von der Leiste absticht.
 */
export const GETOENT = 'border-ak-akzent-text bg-ak-heute text-ak-akzent-text'

/** Farben des Filter-Knopfs: offen = orange, Filter gesetzt = getönt, sonst neutral. */
export function filterFarbe(offen: boolean, anzahl: number, neutralHover = ''): string {
  if (offen) return 'border-ak-akzent bg-ak-akzent text-ak-auf-akzent hover:bg-ak-akzent-hover'
  return anzahl ? GETOENT : `border-ak-rand bg-ak-flaeche text-ak-text ${neutralHover}`.trim()
}
