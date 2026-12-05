/**
 * Glättung von `bau-vergleich.mjs`: Laufzeiten und Zeitstempel sind in jedem Bau anders und gehören nicht zum Ergebnis.
 */
export const glatt = (s) =>
  s.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, '<zeit>').replace(/\d+(\.\d+)?\s?(ms|s)\b/g, '<dauer>')
