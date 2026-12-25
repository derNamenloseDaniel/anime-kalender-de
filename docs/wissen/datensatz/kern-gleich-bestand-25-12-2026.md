## Kern gleich Bestand: jede Kernzeile sagt dasselbe wie `titles.json` (25.12.2026)

**Warum es zählt:** `loadAllTitles` legt den Kern über den vollen Bestand (`Object.assign(t, existing)`), und das Panel eines Kerntitels lädt den vollen Bestand gar nicht (`useTitelNachladen`). Der Kern entsteht früh (`13-2-auslieferung.ts`), spätere Schritte schreiben weiter an `titles.json`: Weg aus TMDB und MOTN, `angebotSeit`, `ankuendigung.erwartet`, `sperre`, Netflix-Adressen.

**Gemessen** an zwölf Ständen vom 08.08. bis 24.12.2026 (1.135 Commits am Kern, etwa jeder 94.): `streams` an 7 und 14 Titeln (25.08., 07.09.), `angebotSeit` an 6 bis 13 (Oktober, November), `ankuendigung` an 1 bis 2 (27.09., Dezember). Am 24.12.2026 wichen von 791 Kernzeilen zwei ab (204650, 220622: `ankuendigung.erwartet`).

**Bau:** `pipeline/bau/13-5-kern-gleich.ts`.
- `gleicheKernAn()` übernimmt jede abweichende Kernzeile ganz aus `titles.json` bzw. `cartoons.json` (vorher zwei Schritte für je ein Feld).
- `pruefeKernGleichBestand()` läuft nach dem Titelrang, dem letzten Schreiber von `titles.json`, und bricht den Bau ab: je Titel und Feld eine Zeile mit beiden Werten. Ein Abbruch heißt: Ein Schritt schreibt nach dem Angleichen noch an den Bestand; ihn davor einreihen.

**Neues Feld am Titel:** Es kommt von selbst in den Kern und wird geprüft. Soll der Kern es weglassen, steht es mit Grund in `KERN_LAESST_WEG` (dort `tr` und `os`, nur die Datenbank liest sie). Weglassen ist die einzige erlaubte Abweichung: Ein anderer Wert im Kern überschriebe den richtigen.

**Übrige Kurzdateien, keine Lücke:** `woche.json`, `saison-kopf.json`, `datenbank-kacheln.json` und `datenbank-kopf.json` werden nach der Prüfung aus den fertigen Dateien geschnitten und gegen sie verglichen. Über den vollen Bestand legt der Browser nur den Kern: Panel, Newsletter-Seite und Suche warten auf den vollen Datensatz, die Kopf- und Kacheldaten sind nur der Start.

Prüfungen: `check-kern-gleich.ts`, `check-kern-gleich-bau.ts` (echte Phase 13), `check-kern-angebot-seit-verdrahtung.ts`, `check-kern-erwartet.ts`.
