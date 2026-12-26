<!-- Fortsetzung von „3. Antworten auf die Fragen“ (Teil 5 von 5), Teil 1: 3-antworten-auf-die-fragen.md -->
### g) Reihe und Reihenübersicht

- Alle vier Titel stehen in Reihe 527 (`reihen-von-hand.yaml:99` führt 158871 bereits; die drei Kennungen kommen dort und `ids` in `data/spinoff-von-hand.yaml:131` dazu), jeweils `eigenesWerk` (zählen nicht in „Hauptserie von 25“, `check-pokemon-staffeln.ts:76`). Der Reihenkopf „Pokémon“ trägt `staffelBis` 5 nur für die Hauptserie; Horizonte trägt `staffelBis` künftig gar nicht mehr (`pipeline/bau/13-4-zusatzdateien.ts:292`, `shared/titles.ts:156,203`).
- **Benennung:** Titelnamen „Pokémon Horizonte – Staffel N“ (eigener Name, keine Beschriftung durch `staffelMarken`, `shared/titles.ts` „Nummern gibt es nur, wo sie etwas unterscheiden“).
- **Sortierung ist ein echtes Risiko:** `ausstrahlungsZeit` (`shared/titles.ts`) sortiert nach `jpStart`/`jpYear`; die vier Titel erben dasselbe Jahr 2023. Bei Gleichstand entscheidet sonst die Kennung, und Staffel 4 (158871) stünde vor Staffel 1 (6.000.xxx). Lösung: Tie-Break über `staffelQuelle`/Staffelnummer, Wächter dafür in Schritt 6.
- **„F148“** kommt in `docs/wissen/*.md`, `CLAUDE.md` und `ARCHITEKTUR.md` nicht vor (Suche am 22.11.2026, 0 Treffer); gemeint ist vermutlich die Staffelzählung der Reihenübersicht (`staffelMarken`, `shared/staffel-zaehlung.ts`). Der Bauer prüft den Fall dort anhand der Reihe 527 (Schritt 6), ohne die Annahme als belegt zu behandeln.

### h) Weitere Titel derselben Form (nur Zählung)

- **Titel mit Staffelgrenzen in der Yaml, ein AniList-Eintrag, mehrere deutsche Staffeln:** 9 (`folgen/*.json` mit `s` > 1 Eintrag, 22.11.2026): Pokémon 527 (5 Staffeln), Advanced Generation 1564 (4), Diamant & Perl 1565 (4), Sonne & Mond 97634 (3), Reisen 112153 (3), Schwarz & Weiß 9107 (2), Schwarz & Weiß Staffel 2 14093 (2), XY 19291 (2) und Horizonte 158871 (4). `data/curated/pokemon-staffeln.yaml` hat 8 Titel mit mehr als einer Staffel (5/4/4/2/2/2/3/3) und weitere 4 mit einer.
- **TOGGO führt mehrere Staffeln, aber keine Staffelgrenzen in der Yaml:** 7 weitere Titel: Naruto 20, Naruto Shippuden 1735, Boruto 97938, Sylvanian Families 187052, Beyblade X 165159, Beyblade Burst QuadStrike 166062, Super Wings 10012621 (PR 4563 hat die TOGGO-Zählung für fünf davon korrigiert).
- Die Umkehrung (eine Plattformserie, mehrere AniList-Einträge) ist der Normalfall `sharedWith` (655 Einträge).
