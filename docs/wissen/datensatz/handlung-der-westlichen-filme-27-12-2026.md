## Handlung der westlichen Filme (27.12.2026)

- **Seite:** Bau und Panel sind dieselben wie bei den Cartoons: Satz und TMDB-Text eines Films stehen in `public/data/synopses/c<n>.json` ([Teil](handlung-der-cartoons-in-gruppendateien-26-12-2026.md)), geladen erst mit dem Panel. Ein Satz kostet beim Start nichts.
- **Dateien:** `data/curated/ein-satz-handlung/filme-NN.yaml`, höchstens 200 Titel je Datei, Einträge wie in `teil-01.yaml`. `filme-00.yaml`: Filme mit nahem Termin; ab `filme-01` eine Datei je Block, nach Bekanntheit (noch nicht angelegt: füllt sich blockweise).
- **Kennung:** wie in `animationsfilme.json`, also `-(100 000 000 + tmdbId)` (Coco: `-100354912`). `umfang` gibt es nicht.
- **Prüfungen:** Länge und Form (`check-handlung-satz.ts`) gelten je Datei, die Nähe zum TMDB-Text prüft `check-handlung-satz-bestand.ts` gegen Serien und Filme (`liesWestliche`). Bis 27.12.2026 las sie nur `cartoons.json`: Jeder Film-Satz hieße „Titel nicht im Bestand“ und wäre ungeprüft live gegangen.
