/**
 * Wiederholung für Tests mit Zeitgrenze (Lehre N-150, 12.12.2026): Eine einzelne Messung auf einem ausgelasteten CI-Rechner liegt gelegentlich
 * knapp über der Grenze (Lauf 48857487247: „Kalender sichtbar“ 1360 ms gegen 1344 ms; Lauf 48874808383: Handy 227 ms gegen Desktop 277 ms,
 * obwohl das Handy 4× gedrosselt war). Last macht Messungen nur langsamer, nie schneller als die wahre Zeit: Ein Versuch, der die Grenze
 * einhält, ist deshalb Beleg genug. Eine echte Verlangsamung reißt die Grenze in JEDEM Versuch und bleibt rot.
 *
 * `messe(nr)` liefert ein Ergebnis, `gelingt(ergebnis)` urteilt darüber. Wiederholt wird nur bei Misserfolg (kein Mehraufwand im Normalfall),
 * höchstens `versuche`-mal. Rückgabe: `{ gelungen, ergebnis (der erste gelungene, sonst der letzte), alle }`.
 */
export const VERSUCHE = 3

export function ersterGelungener(messe, gelingt, versuche = VERSUCHE) {
  const alle = []
  for (let nr = 0; nr < versuche; nr++) {
    const ergebnis = messe(nr)
    alle.push(ergebnis)
    if (gelingt(ergebnis)) return { gelungen: true, ergebnis, alle }
  }
  return { gelungen: false, ergebnis: alle[alle.length - 1], alle }
}
