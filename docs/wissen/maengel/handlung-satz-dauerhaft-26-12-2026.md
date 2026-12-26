## `handlung-satz`: kein Titel bleibt ohne eigenen Satz (26.12.2026)

Vorgabe von Daniel: je Titel und Staffel der eigene Kurztext; fehlt der Stoff, auf die Mangelliste und schreiben, sobald es Infos gibt.

- **Mangelart:** `handlung-satz` ersetzt `handlung-de` (Wirkung 2, Handarbeit). Offen ist ein Titel ohne Satz oder mit einem Satz nur zur Reihe (`umfang: reihe`). Die Art gilt als einzige auch für Cartoons (`cartoons: true` in `REGELN`, gelesen aus `cartoons.json` und `synopses/c<n>.json`).
- **Startwert**, gemessen am Bestand von main (12c607a429, 26.12.2026): 1.571 Titel, davon 16 von 2.933 Anime und 1.555 von 1.560 Cartoons.
- **Vorrat und Ratsche:** `tools/handlung-satz-vorrat.json` führte die 1.551 davon ohne Suchbefund, alles Cartoons; seit den Sätzen aus #8223 ist er leer, 184 Cartoons ohne auffindbare Handlung stehen in der Suchliste. Es darf keine Kennung dazukommen (`check-handlung-offen.ts`, im PR gegen den Stand davor). Die Datei bleibt mit leerer Liste stehen.
- **Suchliste:** `data/handlung-offen.json` führt Titel, zu denen die Suche nichts ergab: Suchdatum, gesuchte Quellen, Grund. Sie bleiben Mangel. Wieder fällig: Meldung in `news.json` oder Starttag nach dem Suchdatum, sonst nach 30 Tagen (`tools/handlung-offen.mjs`). `node tools/maengel.mjs --top --loesbar` blendet sie aus, solange die Suche ruht.
- **Täglich:** `check-handlung-offen-bestand.ts` läuft in `check:bestand` und warnt mit Titel und Kennung. Sie sperrt nie und druckt keine Quarantäne-Marke. Dazu nennt die Lauf-Meldung den Titel als „Mängel neu: handlung-satz“.
- **Neuer Titel:** Rezept `.claude/handgriffe/handlung/satz-fuer-neuen-titel.md`.
