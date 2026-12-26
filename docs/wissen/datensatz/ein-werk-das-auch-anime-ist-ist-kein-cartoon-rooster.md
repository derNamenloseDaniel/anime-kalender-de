## Ein Werk, das auch Anime ist, ist kein Cartoon: Rooster Fighter (09.10.2026)

Daniel (08.10.2026, 23:55): „Rooster Fighter" stand zweimal im Bestand, als Anime (AniList 179813, `ak` 16072, MAL 59393, Disney+ mit Deutsch) und als
Cartoon (TMDB 259819, Disney+ ohne Deutsch-Angabe). Ursache: `fetch-cartoons.ts` holt alle TMDB-Serien mit Genre Animation und `schreibeCartoons()`
legt sie an, ohne den Anime-Bestand zu kennen. Regel (Daniel): Was AniList, aniSearch oder MAL als Anime führen, ist ein Anime.

Umsetzung: `pipeline/lib/cartoon-zwilling.ts` (reiner Vergleich), `pipeline/bau/cartoon-zu-anime.ts` (läuft nach `ohne-synchro.json`, damit nur ein
tatsächlich ausgelieferter Zwilling den Cartoon ersetzt). Belegt ist ein Zwilling über die TMDB-Kennung aus `tmdb-titles.json`, sonst über den vollen
normalisierten Namen; dazu immer Jahr (±1) und Folgenzahl (gleich oder ganzes Vielfaches, TMDB zählt Staffeln). Ein Cartoon hat keine MAL-Kennung; MAL und
aniSearch kommen über den Anime-Titel (`malId`, Titel `10_000_000+id`) ins Spiel. Passt Jahr oder Folgenzahl nicht, bleibt der Cartoon stehen und muss in
`ZWILLING_AUSNAHMEN` begründet sein. Der Umzug steht in `data/cartoon-umzug.json` (wächst nur) und wird in `ak-umleitung.json` zu `[Cartoon, ak]`: gemerkte
Cartoons (Browser) und `#/…?t=<Cartoon>` ziehen auf den Anime-Titel. Der Worker speichert nur positive Kennungen, dort ändert sich nichts.

Messung 09.10.2026 auf dem Datensatz von `main`: 919 Cartoons, 19 Zwillinge (Rooster Fighter, Devil May Cry, Terminator Zero, Ninja Kamui, Rick and Morty: The Anime,
Mech Cadets, Scott Pilgrim Takes Off, ONI, Tekken: Bloodline, Star Wars: Visions, Pacific Rim: The Black, Fena, Eden, Blade Runner: Black Lotus, Saint Seiya: Knights of the
Zodiac, YooHoo to the Rescue, Larva Island, Pac-Man and the Ghostly Adventures, Afro Samurai), 7 gleichnamige, aber andere Werke in `ZWILLING_AUSNAHMEN` (Bakugan ungeklärt).
Bei 9 der 19 fehlt dem Anime-Titel ein Anbieter, den der Cartoon nannte (Devil May Cry, Mech Cadets, ONI,
Pacific Rim, YooHoo, Fena, Blade Runner, Saint Seiya, Afro Samurai) — diese Anbieter übernimmt der Anime-Titel als Weg mit `herkunft: "tmdb"` und ohne Sprachangabe (Projektziel 4; `uebernehmeAnbieter`, Zusicherung in `check-cartoon-zwilling.ts`).
Der Vergleich nutzt nur ausgelieferte Dateien; Titel, die nur im AniList-Katalog liegen, sind erst dann Zwillinge, wenn `ohne-synchro.json` sie führt.

**Zweiter TMDB-Eintrag unter fremdem Namen (26.12.2026).** TMDB führt manche Serie doppelt, einmal unter dem Namen eines anderen Landes und oft ohne Jahr
(„El Jinete Sable y los comisarios estrella“ = Saber Rider). Name, Jahr und Kennung treffen dann nichts, und `findeZwillinge` ging ohne Meldung weiter.
Der Bau warnt jetzt (`ohneKandidat`), wenn ein solcher Cartoon Japan als Herkunft nennt oder ohne Jahr ein Studio aus dem Anime-Bestand trägt: zuordnen in
`ZWILLING_VON_HAND` oder begründen in `HERKUNFT_GEPRUEFT`. Zwei Cartoon-Einträge derselben Serie stehen in `SERIE_VON_HAND` (`lib/cartoon-aufnahme.ts`): Es bleibt
der mit dem ADN-Weg, ergänzt um Name, Beschreibung und Start des anderen; dessen Kennung zieht über `data/cartoon-umzug.json` um (Ziel dann eine negative Kennung).

Messung über 1.560 Cartoons: 4 schon Anime, 2 doppelte Cartoons. Was die Fälle fand: Namen in 12 Sprachen bei Wikidata (P4983, P8729, P4086, P1985),
JustWatch-Treffer mit fremder TMDB-Kennung, gleiche Folgentitel. Bakugan zählt TMDB in halben Folgen (338 über fünf Teile, AniList 50, 52, 26, 30, 13).

**Beschreibung einer anderen Serie:** `FALSCHE_BESCHREIBUNG` (ebenda) streicht sie, solange TMDB den falschen Anfang führt. Gelesen wurden alle 992 deutschen
Beschreibungen, 846 zusätzlich gegen die Einleitung bei Wikipedia; falsch war nur Lucky Fred.
