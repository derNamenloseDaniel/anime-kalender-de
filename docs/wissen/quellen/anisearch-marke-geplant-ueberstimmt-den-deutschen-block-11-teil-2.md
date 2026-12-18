<!-- Fortsetzung von „aniSearch-Marke „Geplant“ überstimmt den deutschen Block (11.10.2026)“ (Teil 2 von 2), Teil 1: anisearch-marke-geplant-ueberstimmt-den-deutschen-block-11.md -->
### Eine Marke, drei Dateien (11.10.2026, Nachtrag zu D-24)

Der Prüfer fand: `anisearch-dubs.json` zählt 36 Titel mit `p`, `anisearch-eintraege.json` 8, und Psyren, Hotaru no Yomeiri, Shuiro no Kamen und Hyouken II standen nur in der zweiten. **Kein Widerspruch, sondern verschiedene Abdeckung:** Alle drei Dateien stammen aus derselben aniSearch-Antwort und tragen dieselbe Marke (Eintragsdatei gegen Dub-Liste: 8.274 von 8.274 gleich; Auszug je Titel gegen Dub-Liste über die Brücke: 8.117 von 8.117 gleich).

- `anisearch-dub-ids.json` (aniSearch-Kennung → Marke, alle Einträge mit Deutsch) ist die Wahrheit.
- `anisearch-dubs.json` (Titel-Kennung → Marke) ist der Auszug für die Titel, die beim Abruf eine aniSearch-Kennung hatten, und kennt als einziger das `-`. Er ist älter als die Brücke (`anisearch.json`, Katalogabgleich, Handdatei): neun Titel fehlten am 11.10.2026 (vier mit `p`: Psyren, Hyouken II, The Vermilion Mask, Firefly Wedding; fünf mit `d`: BeyWheelz, Rick and Morty: The Anime, Spycies, The Lord of the Rings: The War of the Rohirrim, Titipo Titipo 2).
- `anisearch-eintraege.json` trägt die Marke je aniSearch-Kennung am Eintrag (`dub`); sie gilt für die Titel, die nur bei aniSearch stehen.

**Ein Leser:** `lib/anisearch-marke.ts` (`deutschMarke`, `dubsNachTitel`, `dubIdsNachAnisearch`); die Brücke steht in `anisearchBruecke()` (`lib/anisearch-katalog-ids.ts`), auch der Abruf nutzt sie. Wer die Marke eines Titels braucht, geht nicht mehr an die Dateien. Gegenproben: `pipeline/check-bild-und-synchro.ts` (die drei Dateien laufen nicht auseinander). Folge: Der nächste Abruf (`fetch.ts`, `ausAnisearchDubs`) holt die sieben Titel mit `d`/`p`, die noch hinter dem Toggle stehen (Annahme, nach dem Abruf nachzumessen).
