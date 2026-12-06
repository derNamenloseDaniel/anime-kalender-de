/**
 * Die Antwort des Briefkastens (`?zaehlen=1&nummern=1`) als vier Mengen, aus `briefkastenHolen()` in `amazon.js`
 * herausgelöst (reiner Umbau, Kommentare wörtlich). Liest nur die übergebene Antwort; Zustand und Abruf bleiben
 * beim Aufrufer. Lädt im Manifest vor `amazon.js`.
 */
{
  /** Adressen, Suchadressen, Seiten und Erwartungen aus der Antwort; fehlt ein Feld, steht dort `null`. */
  globalThis.akPrimeBriefkastenLesen = (daten) => {
    return {
      /*
        **`gemeldet` statt `adressen` — der Unterschied kostete jede Meldung
        ihre Wirkung.**

        `adressen` führt nur, was der Datenlauf noch nicht abgeholt hat. Wer
        einen Titel meldete und danach lief ein Datenlauf, fand ihn am nächsten
        Tag wieder in der Prüfliste — die Meldung war da, nur eben nicht mehr
        „im Briefkasten".

        Der Rückfall auf `adressen` gilt für die Minuten zwischen dem Ausrollen
        der Erweiterung und dem des Workers; danach ist `gemeldet` immer da.
      */
      adressen: new Set(Array.isArray(daten.gemeldet) ? daten.gemeldet : daten.adressen),
      /*
        Die Suchadressen, unter denen gemeldet wurde — seit dem 02.09.2026 weiß
        der Briefkasten sie, und damit entscheidet er auch dort. Vorher blieb
        für Suchadressen nur der lokale Vermerk, und der ist nicht abgeglichen.
      */
      suchen: Array.isArray(daten.gemeldeteSuchen) ? new Set(daten.gemeldeteSuchen) : null,
      /* Die Seiten, auf denen schon nachgesehen wurde — siehe `seiteOffen`. */
      seiten: Array.isArray(daten.gemeldeteSeiten) ? new Set(daten.gemeldeteSeiten) : null,
      /*
        Welche Ausgaben zu einem Suchauftrag gehören — bestätigt von Daniel, und
        beim Worker gespeichert. Nicht im Browser: Der erste Anlauf legte es in
        `sessionStorage` ab und war nach einem Neuladen weg (02.09.2026).
      */
      erwartungen: daten.erwartungen && typeof daten.erwartungen === 'object' ? daten.erwartungen : null,
      /* Gewählte Karten, die je gemeldet wurden — ohne Zeitgrenze, anders als `seiten` (06.12.2026, `akPrimeKarteGemeldet`). */
      karten: Array.isArray(daten.gemeldeteKarten) ? new Set(daten.gemeldeteKarten) : null,
    }
  }
}
