/** Wörter, die in der Suche wegfallen dürfen, ohne dass sich der gesuchte Titel ändert. Alle Eingaben sind Wortlisten aus `woerter()` (search.ts). */

const STAFFEL_WORT = /^(season|staffel|saison)$/
const ZAHL_WORT = /^\d{1,2}(st|nd|rd|th)?$/

/** Die Suchwörter ohne Staffelangabe („season 2“, „staffel 3“, „2. staffel“); `undefined`, wenn keine dabei war oder nichts übrig bliebe. */
export function ohneStaffelAngabe(w: string[]): string[] | undefined {
  const weg = new Set<number>()
  w.forEach((x, i) => {
    if (!STAFFEL_WORT.test(x)) return
    if (ZAHL_WORT.test(w[i + 1] ?? '')) { weg.add(i); weg.add(i + 1) }
    else if (ZAHL_WORT.test(w[i - 1] ?? '')) { weg.add(i); weg.add(i - 1) }
  })
  const rest = w.filter((_, i) => !weg.has(i))
  return weg.size && rest.length ? rest : undefined
}
