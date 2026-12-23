## DD-52: fällige Termine mit „≈“ oder „offen“ (23.12.2026)

Anlass: Am 21.12. standen drei Titel zwei Tage später noch als „≈ Neu bei Prime Video“ im Kalender (Issue 7911).

- **Regel** (`tools/daten-detektiv/regeln-seite-faellig.ts`): Termin seit mehr als 24 Stunden fällig, `estimated` oder `sprache`, ohne TV und ohne Ausgebliebene. Je Fund Titel, Anbieter, Tage überfällig, was fehlt; jüngste zuerst. Stand 23.12.: 122 von 3578 (Datensatz vom Bau davor).
- **Kennzahl:** Das Sammel-Issue führt die Zahl je Tag (30 Tage, Kommentar `dd52-verlauf` im Issue-Text).
- **Meldetag:** `shared/vermutung-beleg.ts` nimmt „≈“ weg, wo ein „im Angebot seit“-Termin am Veröffentlichungstag seiner Anime2You-Meldung beginnt (30 Releases am 23.12.). Widerlegte bleiben. Vorher stand der Meldetag immer als abgeleitet (10.10.2026, #669), weil er kein genannter Starttag ist; „im Angebot seit“ behauptet aber nichts über einen früheren Tag.
