# Schnellweg vor dem langen Weg (2)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Bauen eines Schnellwegs.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

- **Wie:** Die Funktionen, die zwischen Eingabe und Ausgabe liegen, direkt aufrufen (Import, kein Regex), mit den echten Eingaben (letzter Bau, echte Datendateien) — und die Ausgabe gegen die Erwartung halten, die Daniel sieht (Termin im Kalender, Zeile auf der Seite).
- **Vorher rot, nachher grün:** Der Schnellweg muss den Fehler erst nachstellen (`--wie-gebaut` zeigt genau die live fehlenden Fälle), dann mit dem Fix verschwinden lassen. Stellt er den Fehler nicht nach, belegt er nichts.
- **Bau-Reihenfolge nachstellen:** Rechnet der Schnellweg auf dem fertigen Datensatz (`public/data`), entfernt er vorher alles, was im Bau erst **nach** der geänderten Stelle entsteht (dort: Wege mit `herkunft: termin` aus Phase 11-7 für eine Rechnung in Phase 10). Sonst sieht er Felder, die der Bau an dieser Stelle noch nicht hat — #2056 war im Schnellweg grün und live wirkungslos (25.10.2026, nachgebessert in #2064). Testfälle, die eine vorberechnete Map hereinreichen, belegen die Verdrahtung ebenso wenig.
- **Cache-Stand gehört in den Beleg:** Ein Befund am fertigen Datensatz kann am Stand von `data/cache/` hängen statt an einer Phase — 2302 baute auf „`episodes` fehlt in 09-4“, gemessen mit Cache vom 03.09.; mit frischem Cache (`node tools/cache-holen.mjs`) stand `episodes` ab Phase 02 und die wahre Ursache war ein anderer Riegel (28.10.2026). Bau-Zwischenstände misst `AK_PHASE_ZUSTAND=<phase> AK_PHASE_TITEL=<id> npx tsx pipeline/build.ts` (PR 2306).
- **Fehlt ein Schnellweg, wird er zuerst gebaut** — als Werkzeug im Repo, nicht als Wegwerfskript, damit der nächste Fix ihn hat. Vorbild: `tools/cr-termine-vorschau.ts` (anime-kalender-de) rechnet die Widerlegung auf `public/data` neu und vergleicht den Katalog mit den Terminen, ~1,4 s statt ~15 min bis live.
- **Grenze ehrlich nennen:** Was der Schnellweg nicht abdeckt (dort: Änderungen an `data/curated/` brauchen den Bau), steht im Werkzeug und im PR. Für diesen Teil gilt weiter: den langen Weg nehmen und live nachmessen.
- **Erst danach eine Zeitansage.** „Bald live“ sagt nur, wer das Endergebnis schon im Schnellweg gesehen hat.
- **Prüftermin „nach Lauf X“ nennt den Codeweg (Lehre 285, 30.11.2026):** Vorher prüfen, ob ein früherer Lauf denselben Weg schon gefahren ist; nachgezählt wird über den Verlauf je Commit, nicht nur am Termin (bild-fremdsprachig: −150 kamen schon 29.11. 01:33, der Wochenlauf 30.11. brachte nichts).
