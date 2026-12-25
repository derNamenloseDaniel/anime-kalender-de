/**
 * Kalenderprobe für ein Datum, das ein Parser aus Text gelesen hat („32. Jan 2016“, „30. Feb 2016“, „29. Feb 2015“): gibt es den Tag im Kalender?
 * Ein Rundweg über UTC — ein Überlauf verschiebt Monat oder Jahr, ein Tag 0 ebenso — so wie `iso()` in `offiziell-datum.ts`. Wer `false` bekommt, liefert
 * `undefined` (Nichtauskunft) statt eines Datums, das als Termin- oder Folgenanker nie stimmen kann. Die Aufrufer lesen das Jahr vierstellig.
 */
export function istKalenderTag(jahr: number, monat: number, tag: number): boolean {
  const d = new Date(Date.UTC(jahr, monat - 1, tag))
  /* Jahr und Tag genügen: ein Monat außerhalb 1–12 wechselt das Jahr, ein Tag außerhalb des Monats (0, 31. Feb., 32) wechselt den Tag. */
  return d.getUTCFullYear() === jahr && d.getUTCDate() === tag
}

/** Jahr zu einem Monat, den ein Artikel ohne Jahr nennt: das der Veröffentlichung; nennt ein Dezember-Artikel den Januar, das nächste. */
export function jahrOhneAngabe(monat: number, veroeffentlicht: string): number {
  const jahr = Number(veroeffentlicht.slice(0, 4))
  return monat < Number(veroeffentlicht.slice(5, 7)) - 6 ? jahr + 1 : jahr
}
