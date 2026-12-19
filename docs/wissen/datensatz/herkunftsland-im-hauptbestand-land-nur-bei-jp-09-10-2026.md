## Herkunftsland im Hauptbestand: `land` nur bei ≠ JP (09.10.2026)
Quelle ist `countryOfOrigin` aus AniList (Produktionsland, nicht die Vorlage); `titles.json` und
`titles-core.json` tragen `land` (zwei Buchstaben) nur, wenn es nicht JP ist, Kennungen ab
10.000.000 nie (Unbekannt, nichts raten). Zusicherung: `landFehler()` in `pruefung.ts` und
`pipeline/check-herkunftsland.ts` (Eintrag in `tools/check-logic-liste.txt`; ein npm-Skript `check:herkunftsland` gibt es nicht). Alt-Einträge ohne das Feld holt `nochOffen` in `fetch.ts` einmal neu
(Backfill im ersten CI-Datenlauf). Simulation auf dem Stand 09.10.2026: Hauptbestand KR 31,
CN 27 (Kern: CN 3, KR 1); gzip +431 B bzw. +38 B. Oberfläche folgt separat.
