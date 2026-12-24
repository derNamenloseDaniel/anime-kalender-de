/** Die Felder zu „gemeldet, noch nicht bestätigt“ (`shared/anbieter-stand.ts`). */
export interface Meldungsstand {
  /** Name des Magazins, solange nur es den Anbieter nennt; der Bau leitet es ab. */
  gemeldet?: string
}

export interface MeldungsstandRelease extends Meldungsstand {
  /** Die im Artikel verlinkte Amazon-Seite dieses Titels. */
  meldungSeite?: string
}
