/**
 * Wiederholung für Tests mit Zeitgrenze (Lehre N-150, 12.12.2026): Eine einzelne Messung auf einem ausgelasteten CI-Rechner liegt gelegentlich
 * knapp über der Grenze (Lauf 48857487247: „Kalender sichtbar“ 1360 ms gegen 1344 ms; Lauf 48874808383: Handy 227 ms gegen Desktop 277 ms,
 * obwohl das Handy 4× gedrosselt war). Last macht Messungen nur langsamer, nie schneller als die wahre Zeit: Ein Versuch, der die Grenze
 * einhält, ist deshalb Beleg genug. Eine echte Verlangsamung reißt die Grenze in JEDEM Versuch und bleibt rot.
 *
 * `messe(nr)` liefert ein Ergebnis, `gelingt(ergebnis)` urteilt darüber. Wiederholt wird nur bei Misserfolg (kein Mehraufwand im Normalfall),
 * höchstens `versuche`-mal, dazwischen `pauseMs` Pause (N-324: die Versuche liefen Schlag auf Schlag, eine Lastspitze traf sie alle;
 * die Pause gibt ihr Zeit abzuklingen und kostet im Normalfall nichts). Rückgabe: `{ gelungen, ergebnis (der erste gelungene, sonst der letzte), alle }`.
 */
export const VERSUCHE = 3

/** Blockierende Pause ohne Prozessorlast (Tests laufen synchron). */
export function schlafeEcht(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

export function ersterGelungener(messe, gelingt, versuche = VERSUCHE, pauseMs = 0, schlafe = schlafeEcht) {
  const alle = []
  for (let nr = 0; nr < versuche; nr++) {
    if (nr > 0 && pauseMs > 0) schlafe(pauseMs)
    const ergebnis = messe(nr)
    alle.push(ergebnis)
    if (gelingt(ergebnis)) return { gelungen: true, ergebnis, alle }
  }
  return { gelungen: false, ergebnis: alle[alle.length - 1], alle }
}

/** Asynchrone Pause (Läufe im Browser warten auf Zusagen, kein Blockieren des Prozesses). */
export function schlafeAsync(ms) {
  return new Promise((fertig) => setTimeout(fertig, ms))
}

/**
 * Wie `ersterGelungener`, aber `messe(nr)` und `schlafe(ms)` dürfen Zusagen (Promises) liefern. Statt `gelingt` urteilt `fehler(ergebnis)`:
 * eine Fehlerliste, leer = gelungen. Pause nur nach Misserfolg, vor dem nächsten Versuch.
 */
export async function ersterGelungenerAsync(messe, fehler, versuche = VERSUCHE, pauseMs = 0, schlafe = schlafeAsync) {
  const alle = []
  for (let nr = 0; nr < versuche; nr++) {
    if (nr > 0 && pauseMs > 0) await schlafe(pauseMs)
    const ergebnis = await messe(nr)
    alle.push(ergebnis)
    if (fehler(ergebnis).length === 0) return { gelungen: true, ergebnis, alle }
  }
  return { gelungen: false, ergebnis: alle[alle.length - 1], alle }
}
