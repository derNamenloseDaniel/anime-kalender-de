/** Was gleichnamige Teile einer Reihe im Namen trennt (`pipeline/lib/namens-zusatz.ts`); fehlt an allen übrigen Titeln und Terminen. */
export interface GleichnamigerTitel {
  /** Mit Trennzeichen: „: Staffel 2“, „ (2018)“. `anzeigeName` hängt ihn an; `titleDe` bleibt der belegte deutsche Titel. */
  namensZusatz?: string
}

export interface GleichnamigerTermin {
  /** Der Name im Kalender, wenn `name` aus der Quelle nicht sagt, welcher Teil gemeint ist. */
  anzeige?: string
}
