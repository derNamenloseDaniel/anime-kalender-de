<!-- Fortsetzung von „Lösungskarte: Wege zu vollen Daten (21.11.2026)“ (Teil 4 von 6), Teil 1: loesungskarte-wege-zu-vollen-daten-21-11-2026.md -->
**Rang 10b gemessen (22.11.2026, Auftrag `folgentitel-wiki-2211`): de.wikipedia-Episodenlisten für die Synchro-Titel mit offenem `folgentitel` bringen praktisch nichts.** Zählbasis: 92 Titel mit `streams[].dub` und weniger benannten Folgen als `episodes` (Format ≠ MOVIE, noch nicht in `wikipedia-folgen.json`), je Titel die festen Seitennamen des Abrufs (`<Name>/Episodenliste`, `<Name> (Anime)/Episodenliste`, `<Name>`, `<Name> (Anime)` für `titleDe`/`titleEn`/`titleRomaji`) über `/wiki/<Seite>?action=raw`, 1 s Abstand:
- **Ein** Treffer mit voller deutscher Liste: 10004749 Es war einmal … der Mensch (Seite „Es war einmal … der Mensch“, 26 von 26 Folgen, ohne deutsche Erstausstrahlung). Zwei Titel (21665, 102498) blieben mit Netzfehler offen.
- Von Hand geprobte Seitennamen: „Miraculous – Geschichten von Ladybug und Cat Noir/Episodenliste“ (183 Folgen, Gesamtliste über alle Staffeln, unser 10011124 hat 26), „Mushoku Tensei/Episodenliste“ (48, S1+S2 in einer Liste, unser 146065 hat 13), „Kusuriya no Hitorigoto/Episodenliste“ (48 Zeilen, aber japanische Titel statt deutscher). Eine Gesamtliste an einen Staffeltitel zu hängen ist das Staffelstart-Problem (`firstEpisodeNumber`), kein Gewinn. Seiten ohne lesbare Liste (Parser findet 0): K-On!, Yu-Gi-Oh! GX/5D’s, Bleach, Pokémon, Pac-Man.
- **Selbst der eine Treffer senkt `folgentitel` nicht:** `data/wikipedia-folgen.json` liest der Bau nur für Nummer und `ead` (`deutscheFolgen`, `ohneWikiVersatz`, TV-Termine, Erstausgabe); der Titel `dt` fließt nicht in `folgen/<id>.json`. Wirkung würde erst eine neue Stufe in `folgentitel-stufen.ts` bringen (Wikipedia-`dt` als Quelle, Gegenprobe gegen die Folgenzahl).
- Folgerung: Rang 10b nicht als Titellisten-Erweiterung bauen. Lohnt nur als eigene Stufe mit Seitenzuordnung je Titel von Hand (`id → Seite`) und Prüfung „Liste deckt genau die Folgenzahl dieses Titels“; erwartet ≤ 1–3 Titel von 294.

**genre (173 offen; 158 aniSearch-Zeilen, 12 AniList, 3 Eigentitel)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) `anisearch-eintraege.json` `g` | **131** von 158 | S (Zuordnungstabelle von 21 deutschen aniSearch-Genres auf AniList-Genres, z. B. „Actionkomödie“ → Action + Comedy, „Unbestimmt“ → nichts) | niedrig | **ja** |
| (a) TMDB `genreIds` | 75 (überschneidet sich) | S | mittel (TMDB-Genres grob: „Animation“) | nur Rückfall |
| AniList | 0 von 12 haben heute ein Genre | — | — | Ausnahme |
| (c) Franchise | 16,3 % gleich | — | — | nein |

**Genre-Rest, TMDB-Rückfall (22.11.2026, Auftrag genre-rest-2211):** `bau/genre-aus-tmdb.ts` (Phase `11-wege-abschluss`) setzt für Titel ohne Genre aus AniList/aniSearch die Genres aus `genreIds` in `data/tmdb-titles.json` (Tabelle `TMDB_GENRE`, nur Animation-Treffer, mehrdeutige Zuordnungen nie) und kennzeichnet sie mit `genreQuelle: 'tmdb'` (Muster `fskQuelle`). Gemessen am committeten Datensatz: 51 offen → 41; 3 von 14 AniList/eigenen, 6 von 28 „g leer“, 1 von 5 „Ganbatte“, 0 von 4 „Unbestimmt“ (TMDB nennt dort nur Animation/Familie/Doku). Der Rest von 41 ist ohne Quelle nicht füllbar (Ausnahme, nicht raten). AniList-Gegenprobe 22.11.: 16570, 135255, 10282 haben dort `genres: []`.

**wertung (108 offen; 50 AniList, 55 aniSearch-Zeilen, 3 Eigentitel)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) AniList neu holen (`averageScore`) | 22 von 50 haben heute eine | S (Cache-Frische, Auftrag `auto-arten-2111`) | niedrig | ja |
| (a) AniList `meanScore` als Rückfall | 48 von 50 | S | mittel (weniger Stimmen; kennzeichnen) | ja, wenn eine Mindestzahl Stimmen gilt (Feld `stats.scoreDistribution`); **gebaut 22.11.2026** (Schwelle 10 Stimmen, `scoreQuelle: 'anilist'`, [quellen.md](../quellen.md) „Bewertung“); wirkt, sobald der Zwischenspeicher `meanScore`/`stats` trägt (Rang 7b) |
| aniSearch-Zeilen | kein erlaubter Weg (Wertung nur auf der Seite) | — | — | Ausnahme „ohne-anilist“ (55) |

**studio (105 offen; 40 AniList, 62 aniSearch-Zeilen, 3 Eigentitel)**
