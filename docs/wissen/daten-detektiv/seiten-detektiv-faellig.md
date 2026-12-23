## DD-52: fällige Termine mit „≈“ oder „offen“ (23.12.2026)

Anlass: Am 21.12. standen drei Titel zwei Tage später noch als „≈ Neu bei Prime Video“ im Kalender (Issue 7911).

- **Regel** (`tools/daten-detektiv/regeln-seite-faellig.ts`): Termin seit mehr als 24 Stunden fällig, `estimated` oder `sprache`, ohne TV und ohne Ausgebliebene. Je Fund Titel, Anbieter, Tage überfällig, was fehlt; jüngste zuerst. Stand 23.12.: 122 von 3578 (Datensatz vom Bau davor).
- **Kennzahl:** Das Sammel-Issue führt die Zahl je Tag (30 Tage, Kommentar `dd52-verlauf` im Issue-Text).
- **Zweite Quelle** (`pipeline/lib/faellig-bestaetigung.ts`, Nachtrag zu Issue 7911): Eine Anime2You-Meldung allein belegt den Anbieter nicht (The Irregular Staffel 2: zweimal bei Aniverse gemeldet, auf der Prime-Seite nicht geführt). „≈“ fällt erst mit JustWatch (deutscher Ton, selber Anbieter und Kanal, selbe Staffel) oder einem Handbeleg, geprüft am Starttag oder danach.
