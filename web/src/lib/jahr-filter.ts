/**
 * **Alte Titel nach Jahrzehnt filtern** (28.12.2026): Die einzelnen Jahre des Filters reichen bis 2000 zurück (`pipeline/bau/12-meta.ts`), 1063 Titel
 * der Datenbank sind älter. Dreißig weitere Pillen überlüden das Filterfeld am Handy, deshalb vier Jahrzehnte.
 *
 * Ein Jahrzehnt steht als Jahr ohne die letzte Ziffer in derselben Liste (`y=199` = 1990er, `y=196` = alles vor 1970). So bleiben die Werte
 * Zahlen, kein echtes Jahr ist dreistellig, und jeder alte Link (`y=1995`) meint weiter genau dieses Jahr. Die Namen stehen in `jahr-text.ts`,
 * weil der Start sie nicht braucht.
 */
export const jahrzehnt = (jahr?: number) => jahr && Math.max(196, Math.floor(jahr / 10))
