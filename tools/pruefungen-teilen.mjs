/**
 * Teilt eine Liste von Prüfungen stabil in zwei Hälften: nach Namen sortiert, gerade Stellen in Hälfte 1, ungerade in Hälfte 2.
 * Anlass: `akroot-schreibziel.test.mjs` wuchs mit der Zahl der Prüfungen über das Zeitlimit des PR-Jobs (Issue 4420, N-272).
 * Rein: keine Dateizugriffe, gleiche Eingabe gleiche Teilung, Reihenfolge der Eingabe egal.
 */
export function haelfte(namen, nummer) {
  if (nummer !== 1 && nummer !== 2) throw new Error(`haelfte: Nummer ${nummer} ist weder 1 noch 2`)
  const doppelt = namen.find((n, i) => namen.indexOf(n) !== i)
  if (doppelt !== undefined) throw new Error(`haelfte: ${doppelt} steht doppelt in der Liste`)
  return [...namen].sort().filter((_, i) => i % 2 === nummer - 1)
}
