## Katalogtitel mit Disc-Termin ohne `anisearch.json`-Eintrag (26.11.2026)

Gezählt am Bestand: 2.924 Titel, 269 ohne Eintrag (155 Katalogtitel ab 10.000.000, 114 AniList-Titel); 248 davon mit Disc/Kauf-Weg. **Ursache:** Katalogtitel stehen per Bauart nie in `anisearch.json` (nur AniList-Schlüssel). Geschlossen seit PR 4854 (`lib/disc-nachlese.ts`, `check-disc-ohne-lesequelle-bestand`): Heute 149 Titel mit frischem oder künftigem Termin, 3 davon ohne Eintrag (11635, 13220, 18543) werden nachgelesen, 0 ohne Lesequelle. Alle 248 haben eine aniSearch-Kennung und eine archivierte Seite.
