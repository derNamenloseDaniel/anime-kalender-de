## Gleichnamige Reihenteile bekommen einen Zusatz (28.12.2026)

Anlass: In 45 Reihen des Hauptbestands trugen zwei oder mehr Teile denselben deutschen Titel („Frieren: Nach dem Ende der Reise“ für Staffel 1 und 2). Panel und Reihenliste sagten es meist, Datenbank, Suche, Kalender, News, Abo und Mail nicht.

- **Wo:** `pipeline/lib/namens-zusatz.ts` (Regel), `pipeline/bau/13-5-namens-zusatz.ts` (Bauschritt, nach den Titeldateien, vor Kern, News und Abos). Er schreibt `namensZusatz` an den Titel und `anzeige` an den Release.
- **Anzeige:** `anzeigeName` hängt den Zusatz an. Wer zählt, abgleicht oder eine Suchadresse baut, nimmt `grundName`. `titleDe` bleibt der belegte Titel.
- **Reihenfolge der Belege:** Staffel oder Teil aus dem englischen, dann japanischen Namen („Season 2“, „Part 2“); Nummer („Tokyo Ghoul:re 2“); Untertitel nach genau unserem Namen („The Conflict“); sonst das Startjahr, bei gleichem Jahr mit Format. Nie eine gezählte Staffel: „Baki (2001)“ und „Baki (2018)“.
- **Der früheste Teil** bleibt ohne Zusatz, wenn alle übrigen einen aus dem Originalnamen haben.
- **Wächter:** `check-namens-zusatz-bestand.ts`: rot, sobald zwei Teile einer Reihe gleich heißen. Zwei Einträge ohne deutsche Fassung, die sich in nichts unterscheiden (Doppeleintrag bei aniSearch), sind eine Warnung.
