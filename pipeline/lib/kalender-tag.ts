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

/** Liegt ein genannter Monat weiter als so viele Monate nach dem Artikel, ist er schon vorbei: nur Januar (November, Dezember) und Februar (Dezember). */
const VORAUS_MONATE = 9

/**
 * Jahr zu einem Monat, den ein Artikel ohne Jahr nennt: das der Veröffentlichung; nennt ein Dezember-Artikel den Januar, das nächste. Nennt ein
 * Januar-Artikel den Dezember („Start: 28. Dezember“, „ab sofort verfügbar“), das vorige; bis zum 25.12.2026 wurde daraus ein Termin elf Monate voraus.
 * `frist`: Das Datum ist ein Ende („Verfügbar bis 31. Dezember“) und liegt nie vor dem Artikel.
 */
export function jahrOhneAngabe(monat: number, veroeffentlicht: string, frist = false): number {
  const jahr = Number(veroeffentlicht.slice(0, 4))
  const voraus = monat - Number(veroeffentlicht.slice(5, 7))
  if (voraus < -6) return jahr + 1
  return voraus > VORAUS_MONATE && !frist ? jahr - 1 : jahr
}
