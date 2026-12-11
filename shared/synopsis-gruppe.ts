import { SYNOPSIS_GROUPS } from './types.ts'

/**
 * Die Gruppe (`synopses/<g>.json`, `disc/<g>.json`), in der die Kennung eines Titels liegt.
 *
 * Nur positive ganze Kennungen (AniList) haben eine Gruppendatei. Cartoons tragen eine negative
 * Kennung und keine: `-5 % 32` ist in JavaScript `-5`, die Datei `disc/-5.json` gibt es nicht
 * (Befund U-07, 02.10.2026). Dort liefert die Funktion `undefined`, der Aufrufer ruft nichts ab.
 */
export function gruppeVon(id: number): number | undefined {
  if (!Number.isInteger(id) || id < 0) return undefined
  return id % SYNOPSIS_GROUPS
}
