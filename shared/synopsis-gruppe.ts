import { SYNOPSIS_GROUPS } from './types.ts'

/**
 * Die Gruppe (`disc/<g>.json`), in der die Kennung eines Titels liegt.
 *
 * Nur positive ganze Kennungen (AniList) haben Disc-Ausgaben. Cartoons tragen eine negative
 * Kennung und keine Datei: `-5 % 32` ist in JavaScript `-5`, die Datei `disc/-5.json` gibt es nicht
 * (Befund U-07, 02.10.2026). Dort liefert die Funktion `undefined`, der Aufrufer ruft nichts ab.
 */
export function gruppeVon(id: number): number | undefined {
  if (!Number.isInteger(id) || id < 0) return undefined
  return id % SYNOPSIS_GROUPS
}

/**
 * Name der Handlungs-Datei eines Titels in `synopses/` (ohne Endung): Anime `<g>`, Cartoons `c<g>` (26.12.2026). Eigene Dateien, damit ein
 * Panel nur die kurze Gruppe seiner Sorte holt.
 */
export function synopsenDatei(id: number): string | undefined {
  const gruppe = gruppeVon(Math.abs(id))
  return gruppe === undefined ? undefined : `${id < 0 ? 'c' : ''}${gruppe}`
}

/** Alle Dateinamen in `synopses/` (ohne Endung), Anime und Cartoons. */
export const SYNOPSEN_DATEIEN: readonly string[] = ['', 'c'].flatMap((vorsatz) => Array.from({ length: SYNOPSIS_GROUPS }, (_, g) => `${vorsatz}${g}`))
