/**
 * Glättung von `bau-vergleich.mjs`: Laufzeiten und Zeitstempel sind in jedem Bau anders und gehören nicht zum Ergebnis.
 * Neben ISO-Zeitstempeln trägt jeder ICS-Termin als `DTSTAMP:YYYYMMDDTHHMMSSZ` die Erzeugungszeit des Baus (Q7p: 60 Unterschiede
 * je Vergleich ohne Codeänderung). Nur diese Zeile wird geglättet; DTSTART/DTEND und alles andere bleiben.
 */
export const glatt = (s) =>
  s
    .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, '<zeit>')
    .replace(/^DTSTAMP:\d{8}T\d{6}Z/gm, 'DTSTAMP:<zeit>')
    .replace(/\d+(\.\d+)?\s?(ms|s)\b/g, '<dauer>')
