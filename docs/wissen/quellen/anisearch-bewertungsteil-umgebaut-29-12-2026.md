## aniSearch: Bewertungsteil umgebaut (29.12.2026)

Zwischen dem 28. und 29.12.2026 hat aniSearch den Abschnitt `ratings` umgebaut. „Klarwert 3.70 = 74%“ heißt jetzt „Community“ mit `<small>74 / 100</small>`, die fünf Balken stehen in `<ul class="rs-bars">` (gleiche `aria-label`), die Tabelle `ratingstats` und der Abschnitt `status` (Mitgliederstatistik) fehlen.

- Leser: `parseKlarwert` und `parseStimmen` in `pipeline/lib/anisearch-bewertung.ts` verstehen beide Formen; das Archiv ist gemischt, bis jede Seite neu geholt ist.
- „Meine Bewertung“ steht daneben in derselben Schreibweise und zählt nie.
- Aufgefallen durch `check-anilist-wertung.ts` (liest die echte Seite 10): Beide Sammel-PRs vom 29.12. blieben rot liegen. Ohne diesen Test wären die Wertungen still auf AniList zurückgefallen.
- Gemessen an den 218 neu geholten Seiten von PR 8610: 216 mit Wertung, keine verloren, keine mit weniger Stimmen.
