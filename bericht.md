## Bauer fertig · ratsche-summe · PR 5489 (Runde 1 umgesetzt)

- Ansatz (b): Ratsche gegen den Stand der Merge-Basis; in der Kette (Tiefe-1-Checkout) lädt `git fetch --deepen=1` die Eltern des Merge-Commits nach (A1, belegt an echten Flachklonen Tiefe 1 und 2); ungeborener HEAD gibt Warnzeile statt Absturz (A5).
- Am nachgestellten Fall belegt: drei PR je +10 unter der Luft (13224 → 13234): alt einzeln grün, zusammen rot; neu einzeln rot. Rotes main (200) lässt senkende Commits durch, wachsende nicht (`umfang-pruefen-lauf.test.mjs`, Volllauf; vorher rot, Modul fehlte).
- Ansatz (a) am Fall gerechnet (Merge-Stand gegen aktuelles main): fängt auch die Konvexität (a.js 790 + 10 + 10 → 810, Überlänge 10 über der Grenze), die (b) nicht fängt; nicht gebaut (Kosten, `typescript` fehlt im Nacht-Merger, senkender Commit bei rotem main bliebe gesperrt). (c) nur bewertet.
- Restrisiko und Weg aus dem roten main stehen in betrieb.md (A6/A7); Beschreibung nennt alle sieben Dateien (A8); Tests decken Volllauf, Parser, Umlaut-Pfad, mehrere Dateien (A3/A4).

Rückblick: gut: die Auflagen deckten echte Lücken auf (Kette maß nie gegen die Basis). Schlecht: ich hatte „in der Kette gilt der erste Elternteil“ behauptet, ohne den Flachklon der Kette zu prüfen. Unerwartet: Nachladen per `--deepen=1 origin <sha>` genügt. Vorschlag: Konvexität nur bei Wiederholung in Ansatz (a) lösen. Veraltet: nichts.
