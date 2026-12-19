## 0. Befund: wie Horizonte heute gebaut ist (gemessen)

| Stelle | Stand heute |
|---|---|
| `titles.json` | ein Titel, `id` 158871, `franchiseId` 527 (Pokémon), `eigenesWerk: true`, `anisearchId` 17947, `episodes` fehlt |
| `releases.json` | 3 Releases: `pokemon-horizonte-s4-rtlplus` (batch, `firstEpisodeNumber` 137, 1 Folge), `auto-158871-tv-super-rtl` und `auto-158871-tv-toggo-plus` (weekly, `episodeCount` 58, `episodeCountAssumed`, `zeiten` für Folge 1–58) |
| `events.json` | 117 Termine: 58 + 58 TV, 1 RTL+ |
| `streams` | Netflix `dubRanges` 2–44 (nur Staffel 1), RTL+ `dubRanges` 1–136 (durchlaufend); TOGGO als `watchLinks[].toggo`, Blöcke mit eigenem Feld `staffel` (S1 11 Blöcke, S2 44, S3 46, S4 1); kein Prime-Weg |
| `folgen/158871.json` | `f` 122 Zeilen (aniSearch, durchlaufend 1–122), `de` `[[1,137]]`, `s` `[[1,1,45],[2,46,89],[3,90,136],[4,137]]`; `zaehlung.json` `[137,137,1]` |
| `franchises.json` | Mitglied von Reihe 527 mit `eigenesWerk`; Hauptserie trägt `staffelQuelle` 1, `staffelBis` 5 |

**Die TV-Termine überschreiten schon die Staffelgrenze.** Termine je Ziel-Staffel (Grenze 45/46): Super RTL 45 in Staffel 1 und 13 in Staffel 2 (46 am 07.11.2026, 58 am 21.11.2026), TOGGO plus ebenso, RTL+ 1 in Staffel 4. Ein Release gehört also nicht einer Staffel; es muss geschnitten werden. Das Schnittmaß liefert die Folgennummer des Termins.

**Aufteilung der Folgenliste `f` (aniSearch, Stand 01.09.2026):** Staffel 1 45, Staffel 2 44, Staffel 3 33 (aniSearch endet bei 122), Staffel 4 0.

**Wo es das Muster „Titel aus fremdem Eintrag“ schon gibt:**

- `eigenesWerk` (`pipeline/bau/cartoon-reihen.ts:48,76–83`, `reihenteil-markierung.ts:13–32`) ist nur eine Marke an einem Reihenmitglied, keine eigene Kennung.
- Eigene Titel (`data/eigene-titel.yaml`, `shared/eigene-titel.ts`: `EIGENE_ID_BASIS` 5.000.000 + `nr`, `bau/eigene-titel.ts`) haben **keinen** AniList-Eintrag und tragen Stammdaten, Termine und Cover von Hand; ihre Kennung hängt nicht an einem Elterntitel. aniSearch-Zeilen (ab 10.000.000 + aniSearch-ID, `docs/wissen/datensatz.md` „Teilung“ ab Zeile 1103) sind Titel einer **eigenen aniSearch-Seite**; die Teilung (`pipeline/bau/mal-teilung.ts`, `pipeline/lib/mal-teilung.ts`) lässt dort den AniList-Sammeltitel weichen. Horizonte hat bei aniSearch nur **eine** Seite (17947), also gibt es keine Seiten, die „gewinnen“ könnten.
- Geteilte Anbieterseiten gibt es: `Title.streams[].sharedWith` und `teilBereich` (`shared/types.ts:230–248`; `pipeline/bau/09-7-teilseiten.ts`, `pipeline/lib/teilseiten.ts`) lassen eine Plattformserie mehrere unserer Einträge bedienen, jeder mit seinem Folgenbereich in den Nummern des Anbieters (344 Adressen für 655 Einträge laut Kommentar an `sharedWith`). Das ist die Stelle, auf die der Plan aufbaut.
- `ak`-Umleitung (`zuAk` in `data/kennungen.json`, `pipeline/bau/eigene-titel-umhaengen.ts:34–61`, `ak-umleitung.json`) kennt **nur 1:1** (alt → ein Nachfolger). Bei Teilungen ohne eindeutigen Nachfolger bleibt die alte Kennung ohne `zuAk` (Durarara!!/Kimagure Orange Road, `datensatz.md` Zeile 1118).

**Kein bestehender Titel ist aus einem fremden Eintrag mit eigenen Stammdaten abgeleitet** (Suche `eigenesWerk`, `EIGENE_ID_BASIS`, `10019539`/`10012621`: Treffer sind Marke, Handtitel ohne AniList oder aniSearch-Zeilen). Das Bauteil „abgeleiteter Titel“ ist neu; Vorlage für Datei, Kennungsraum und Wächter ist `eigene-titel`.
