## 2./3. Was fehlt? Mängel je Art (gemessen 16.11.2026)

Nenner, wenn nicht anders genannt: 2.923 Titel in `public/data/titles.json` (Hauptbestand). Weitere Töpfe: 916 Cartoons, 17.769 Titel ohne Synchro (`ohne-synchro.json`), 876 Releases, 4.515 Events (429 davon ab heute). „Sichtbar" = die Oberfläche zeigt das Feld oder dessen Fehlen. Beispiele sind `titles.json`-Kennungen (bei Events/Releases: `titleId`).

### Fehlend

| Art | Zahl | Anteil | sichtbar | Beispiele | schon gemessen | Behebung | Aufwand |
|---|---|---|---|---|---|---|---|
| Cover | 2 | 0,07 % | ja (Kachel/Panel leer) | 10019697, 10020137 | ja: `luecken-titel.json`, `cover-luecken.json` — beide stehen auf der Liste, Wache warnt nur bei neuen; kein Leser | TMDB/aniSearch automatisch, sonst `cover-eigen` von Hand | klein |
| Banner | 310 | 10,6 % | ja (leerer Farbverlauf im Panel-Kopf) | 65, 448, 507 | nein | TMDB-Banner automatisch (`tmdb-banner.json`), Rest keine Quelle | mittel |
| deutscher Titel | 77 (16 davon mit Synchro-Weg) | 2,6 % | ja (Romaji-Ersatz) | 65, 495, 733 | ja: `check-qualitaet` `ohneDeutschenNamen`, `luecken-titel.json` | `data/titel-de.yaml` von Hand; teils aniSearch | klein–mittel |
| deutscher Titel = Romaji (titleEn fehlt, vermutlich unübersetzt) | 56 | 1,9 % | ja | 317, 322, 342 | nein | Verdacht, Handprüfung | klein |
| Handlung deutsch | 72 (23 ohne jede Handlung) | 2,5 % / 0,8 % | ja (Panel) | 3760, 4614, 8438 | ja für „weder de noch en" (23, `luecken-titel.json` „beschreibung"); de allein nein | `handlung-eigen.yaml`, aniSearch/TMDB | mittel |
| Folgentitel: keine Datei (Serie ≥ 2 Folgen) | 39 von 1.768 | 2,2 % | ja (Folgenliste) | 3723, 100049, 151384 | teils: `folgentitel-offen.json` | aniSearch/TMDB/Wikipedia automatisch, `folgentitel-hand.yaml` | mittel |
| Folgentitel: Datei, aber nicht alle Folgen benannt | 217 (120 davon ohne einen einzigen Titel, 76 mit Synchro) | 12,3 % der Serien | ja | 51, 105, 115 | teils (`folgentitel-offen.json`, Umfang nicht geprüft) | wie oben; Titel von Synchro-Serien: 20.506 von 21.374 Folgen haben einen (96 %) | mittel |
| Folgenzahl (TV/ONA/OVA) | 18 (alle Formate 20) | 0,6 % | ja | 21, 235, 966 | ja: `serienOhneFolgenzahl` (16, nur TV) | AniList/aniSearch; Langläufer (One Piece 21) absichtlich offen | klein |
| FSK | 1.232 (498 mit Synchro-Weg) | 42 % | ja (Filter/Panel) | 7, 44, 46 | nein | JustWatch/aniSearch automatisch, sonst FSK-Datenbank von Hand | groß |
| Wertung | 108 | 3,7 % | ja (Sortierung) | 3823, 3828, 8494 | nein | AniList/TMDB automatisch | klein |
| Studio | 105 | 3,6 % | ja (Panel, Filter) | 2033, 2578, 2884 | nein | AniList/aniSearch | klein |
| Genre | 173 | 5,9 % | ja (Filter) | 10282, 16570, 99643 | nein | AniList/TMDB | klein |
| Schlagworte | 194 | 6,6 % | ja (Suche) | 734, 1448, 1572 | nein | automatisch (aniSearch) | klein |
| Laufzeit je Folge | 307 | 10,5 % | ja (Panel) | 384, 395, 1023 | nein | aniSearch/TMDB | klein |
| Jahr | 6 | 0,2 % | ja (Sortierung) | 185515, 204584, 204585 | ja: `luecken-titel.json` „jahr" | AniList/aniSearch | klein |
| Originaltitel | 18 | 0,6 % | ja (Suche) | 105245, 5000001, 5000002 | nein | AniList | klein |
| Sprecher (Datei ohne Rollen) | 412 (149 mit Synchro-Weg) | 14,1 % | ja (Panel, Sprecher-Suche) | 115, 392, 571 | nein | aniSearch automatisch; Rest Handarbeit | mittel |
| Weg: weder Stream noch Kauf-/Link | 209 | 7,2 % | ja | 65, 495, 733 | teils: `ohneVerweis` zählt nur Streams (1.208) | automatisch aus Katalogen; Rest nur Betreiber | mittel |
| Weg: kein Streaming-Weg (nur Kauf oder gar nichts) | 990 (808 mit Stufe ≥ high) | 33,9 % | ja | 7, 24, 26 | ja: `mitStreamingWeg` (1.932), `streaming-luecke-stand.json` | meist Disc-/Ältere Titel ohne Stream — echte Lücke nur, wo ein Anbieter es führt | groß |
| Trailer | 1.801 | 61,6 % | ja (Panel) | 7, 15, 24 | nein | optional, YouTube-Suche | groß, geringer Nutzen |
| Termin trotz laufender Serie (TV/ONA, Synchro, kein künftiges Event) | 3 | 0,1 % | ja (Serie ohne Kalendereintrag) | 165159 Beyblade X, 209872 Ranma 1/2 S3, 213805 Ramparts of Ice S2 | nein | Anbieterkalender automatisch | klein |
| Uhrzeit künftiger Streaming-Folgen | 9 Titel (52 Events von 429) | 12 % der künftigen Events | ja | 20701, 156040, 175914 | nein (`time` wird nur auf Erfindung geprüft, nicht auf Fehlen) | Anbieterkalender; sonst offen lassen | klein |
