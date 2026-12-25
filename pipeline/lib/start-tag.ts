const bekannt = (teil: string | undefined): boolean => !!teil && teil !== '00'

/**
 * Der späteste Tag, den ein Japan-Start noch haben kann: `JJJJ`, `JJJJ-MM`, `JJJJ-MM-TT`, bei aniSearch mit `00` für Unbekanntes (`2027-00-00`).
 * Wie `isoDate` (`bau/titel-hilfen.ts`) mit dem letzten Tag aufgefüllt: Für „lief das in Japan schon?“ ist das die vorsichtige Richtung.
 */
export function spaetesterTag(jpStart: string): string {
  const [jahr, monat, tag] = jpStart.split('-')
  return `${jahr}-${bekannt(monat) ? monat : '12'}-${bekannt(tag) ? tag : '31'}`
}

/** aniSearch-Datum in der Schreibweise des Katalogs: `2027-00-00` → `2027`, `2027-02-00` → `2027-02`; ein genauer Tag bleibt. */
export const ohneUnbekanntes = (von: string): string => von.replace(/(-00)+$/, '')
