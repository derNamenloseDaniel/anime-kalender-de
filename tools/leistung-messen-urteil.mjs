/**
 * Urteil über einen Lauf von tools/leistung-messen.mjs für die Wiederholung in tools/leistung-messen.test.mjs (Lehre N-251, 12.12.2026):
 * Ein ausgelasteter CI-Rechner liefert gelegentlich einen Lauf OHNE Trace-Ereignisse („lange Tasks 0, Summe 0, max 0“, Lauf 48932209752).
 * Ein Lauf gilt deshalb erst als gelungen, wenn das Zeitverhältnis (Handy-Summe > 2 × Desktop-Summe) UND die langen Tasks beider Zeilen
 * passen (Anzahl ≥ 1, größter ≥ 25 ms, Summe ≥ größter). Eine echte Panne (in allen Versuchen keine langen Tasks) bleibt rot.
 *
 * `m` ist ein gelesener Lauf: `{ r: { code }, desktop, handy }`; `desktop`/`handy` sind die Treffer des Zeilenmusters
 * (Index 6 = Summe in ms, 5 = Anzahl, 7 = größter Task) oder null.
 */
export const MIN_TASK_MS = 25

/** Lange Tasks einer Zeile stimmen: mindestens einer, der größte ≥ 25 ms, Summe nicht kleiner als der größte. */
export function langeTasksOk(z) {
  if (!z) return false
  const [anzahl, summe, max] = [Number(z[5]), Number(z[6]), Number(z[7])]
  return anzahl >= 1 && max >= MIN_TASK_MS && summe >= max
}

/** Handy-Summe mehr als doppelt so lang wie die am Desktop (4× CPU-Drosselung). */
export function verhaeltnisOk(m) {
  return Boolean(m.r.code === 0 && m.desktop && m.handy && Number(m.handy[6]) > 2 * Number(m.desktop[6]))
}

/** Lauf gelungen: Verhältnis und lange Tasks beider Zeilen. */
export function laufGelungen(m) {
  return verhaeltnisOk(m) && langeTasksOk(m.desktop) && langeTasksOk(m.handy)
}
