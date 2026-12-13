/**
 * Zeit-Urteile der Tempo-Tests (N-324, 13.12.2026). Befund aus den Kettenläufen vom 12./13.12.: Die Wiederholung (`zeit-wiederholung.mjs`) prüfte
 * in `filter-tempo.test.mjs` nur die langen Tasks und die Disc-Reaktion; die Abstands-Bedingungen danach („Maximum ≥ 1,2 × Median“, 1064 gegen 904)
 * standen ausserhalb und wurden nur einmal gemessen. In `handy-tempo.test.mjs` hing der Drossel-Vergleich („20× mindestens doppelt so lang wie 1×“,
 * 80 gegen 41 ms) gar nicht an der Wiederholung. Hier stehen alle zeitabhängigen Bedingungen als reine Funktionen, die ein Versuch erfüllen muss;
 * der Test wiederholt dann den ganzen Versuch (mit Pause) und urteilt erst nach dem letzten. Grenzen unverändert.
 * Rückgabe: Liste der verletzten Bedingungen (leer = Versuch gelungen).
 */

/** Handy-Lauf von filter-tempo: Form von `{ status, tv, disc }` wie `fahre()` im Test. */
export function filterHandyVerstoesse(h) {
  const v = []
  if (h.status !== 0 || !h.tv || !h.disc) return ['Lauf ohne Messzeilen oder Exit ≠ 0']
  if (h.tv.lange !== 1) v.push('TV: genau ein langer Task')
  if (h.disc.lange !== 0 || h.disc.langeMax !== 0) v.push('Disc: kein langer Task')
  if (!(h.disc.reaktion < 100)) v.push('Disc reagiert sofort (< 100 ms)')
  if (!(h.tv.reaktion > h.disc.reaktion + 100)) v.push('TV träger als Disc (+100 ms)')
  if (!(h.tv.maximum >= h.tv.reaktion * 1.2)) v.push('Maximum ≥ 1,2 × Median')
  if (!(h.tv.langeMax >= h.tv.reaktion * 0.5)) v.push('größter langer Task gehört zur Reaktion')
  if (!(h.disc.stabil >= 250)) v.push('Disc: stabil ≥ 250 ms')
  if (!(h.tv.stabil >= h.tv.reaktion * 0.8)) v.push('TV: stabil folgt der Rechenzeit')
  return v
}

/** Desktop-Lauf von filter-tempo mit hoher Grenze. */
export function filterDesktopVerstoesse(d) {
  if (d.status !== 0 || !d.tv || !d.disc) return ['Lauf ohne Messzeilen oder Exit ≠ 0']
  return d.tv.reaktion > d.disc.reaktion + 50 ? [] : ['Maus-Tipp am Desktop träger als Disc (+50 ms)']
}

/** handy-tempo: dieselbe Rechenarbeit bei 20× muss mindestens doppelt so lang dauern wie bei 1× (beide im selben Versuch gemessen). */
export function drosselVerstoesse({ ohne, mit }) {
  return mit >= 2 * ohne ? [] : [`Stabil-Zeit bei 20× (${mit} ms) mindestens doppelt so lang wie bei 1× (${ohne} ms)`]
}
