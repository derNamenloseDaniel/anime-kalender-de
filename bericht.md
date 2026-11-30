## Bauer fertig · ratsche-summe

- Untergrenze: Ratsche gegen den Stand der Merge-Basis statt gegen die feste Zahl (Ansatz b); (a) Merge-Stand im Nacht-Merger messen und (c) „up to date“ nur bewertet, nicht geschaltet.
- Test rot vor dem Fix (Modul fehlte), danach grün: drei PR je +10 unter der Luft (13224 → 13234), alt einzeln grün und zusammen rot, neu einzeln rot; rotes main (13325) lässt Commit mit 13300 durch, 13326 nicht.
- Echtlauf auf Zweig `fix/ratsche-summe`: Zusatzdatei mit 900 Zeilen → rot (tools 171 statt 70), ohne → grün; auf origin/main weiter feste Zahl.
- Dauer der Prüfung ca. 14 s statt 7 s (Basis wird mitvermessen).

Rückblick: gut: reine Funktionen, Test ohne Git. Schlecht: `eslint`/Lauf der Kette nicht lokal gefahren (nur `umfang-pruefen`, Test, eslint der drei Dateien). Unerwartet: die Werkzeuge `pr-nachrechnen-umfang.mjs` aus betrieb.md (11.11.) gibt es nicht mehr; Klon ist flach. Vorschlag: nach dem Merge Prüfdauer in der Kette messen. Veraltet: betrieb.md Zeile zu `pr-nachrechnen-umfang.mjs` beschreibt ein entferntes Werkzeug. Restrisiko: Konvexität der Überlänge bei gleicher Datei (im Abschnitt festgehalten).
