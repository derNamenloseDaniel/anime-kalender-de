/** Eine Cours-Aussage einer Quelle („zwei aufeinanderfolgende Cours“, „half-year run“); `datum` ist der Tag der Aussage (JJJJ-MM-TT). Belegleiter: `folgenzahl-cours.ts`. */
export interface CoursAussage {
  anzahl: 1 | 2 | 3 | 4
  /** true bei geteilter Reihe (Split-Cour): nur Cour 1 hat Termine. */
  geteilt?: true
  /** Kurzname der Quelle für den Hinweis („ANN“); die Adresse steht in `sources` des Termins. */
  quelle: string
  datum: string
}
