<!-- Fortsetzung von „Datenläufe neu geschnitten (05.10.2026)“ (Teil 2 von 2), Teil 1: datenlaeufe-neu-geschnitten-05-10-2026.md -->
**Abhängigkeiten im Wochenlauf, wo sie stecken** (Datei, die der erste Schritt schreibt und der zweite liest):
`ann-ids.json` (ANN-Zuordnung → ANN-Sprecher), `CR_ZUGANG_FRISCH` per `GITHUB_ENV` (Zugangspaket → Crunchyroll-Tonspur), `rtlplus-katalog.json` (Katalog → Folgen), `anisearch.json` (Texte →
Folgenlisten), `anime-ids.json` (Texte → Titel), `tmdb-titles.json` mit `tmdbId` (TMDB → TMDB-Folgen und JustWatch), `justwatch-audio.json` (JustWatch → Kanal-Gegenprobe). **Rückwärts-/Vorwochen-
Abhängigkeiten** (ein Schritt liest eine Datei, die ein späterer derselben Woche schreibt, sieht also den Stand der Vorwoche): TMDB-Kino liest `tmdb-titles.json`, `cr-offene` liest `anisearch.json` und
`justwatch-audio.json`, die Link-Prüfung liest `anisearch.json`. Die Jobs behalten diese Reihenfolge innerhalb ihrer Familie; umsortieren würde den Datenstand ändern.

**Die sieben Jobs:** `anilist` (Rohdaten, Katalog, Sprecher AniList + ANN; als Einziger legt er `data/cache` ab) → `adn` (teilt AniList-Suchen); `crunchyroll` (Kalender, Zugangspaket, Tonspuren);
`anisearch` (Sperre `anisearch`, ~60 min = bestimmt die Dauer); `tmdb` (TMDB → JustWatch → Gegenprobe → CR-offene, wegen der gemeinsamen Datei `justwatch-handpruefung.json`); `rtl` (Katalog → Folgen,
Link-Prüfung); `sonst`. Jeder Job reicht seinen Fund als eigenen Pull Request ein, `abschluss` meldet die Statusanzeige.

**Gemeinsame Drosselung** (steht nicht im Code als Sperre, nur als Zusage): aniSearch 6 s je Seite — jetzt Sperre `anisearch` (Katalog, Wochen-Job, Tages-Job); AniList 750 ms (Katalog, Sprecher und ADN-Zuordnung
laufen deshalb hintereinander: `adn` hängt an `anilist`); `plus.rtl.de` 400–700 ms (Katalog, Folgen, Link-Prüfung — im selben Job).

**Lehren (in die Skills `stille-ausfaelle-verhindern` und `datenlaeufe-entwerfen` übernommen):**
1. **Ein Workflow-Push macht laufende Sammler nicht mehr rot (Sperre aufgehoben 12.11.2026, Punkt „Workflow-Sperre“ im Abschnitt „Datenläufe liefern mit dem Token der App“).** Bis 07.11.2026 lehnte GitHub den Zweig-Push laufender Sammler ab (05.10.2026: „laufende Läufe fertig laufen lassen“ und „Workflow umbauen“ in einem Auftrag). Ausnahme: `claude-daten-merge.yml` (Claude-Token).
2. **Die Lieferung ist der gefährlichste Schritt eines Sammlers** — alles andere kann man wiederholen. Sie braucht Sicherung (Artefakt), Wiederholung und einen Weg, Gesichertes nachzuliefern.
3. **Wer Dateien eines Laufs in keiner Liste führt, verliert sie lautlos.** Die Warnung `quellen_verloren` macht das sichtbar; neue Ausgabedateien gehören in `tools/quellen-liste.sh`.
4. **Ein Alter, das im Dateisystem steht, ist in der CI keins** (Checkout setzt alle Zeiten). Alter gehört ins Repo (`adn-katalog-stand.json`, `ann-holstand.json`).
5. **Ein Test, der die Cloud-Typen eines anderen Pakets lädt, bricht den Wurzel-Typecheck** (Deploy zweimal rot, 05.10.2026): Was `check:logic` braucht, gehört nach `shared/`.
6. **Vor dem Push `npm run typecheck`, nicht nur die Teilprüfung des geänderten Bereichs.**

**Offen:** Der Test der sieben Jobs am echten Lauf steht aus (erster Lauf nach dem Umbau, Abgleich mit dem Stand vom 28.09.: Dauer, Zahl der Funde je Quelle, PRs). `claude-verpasst-recherche.yml` reicht noch ohne Artefakt ein (der Claude-Schritt widerruft die
Anmeldung; eine Sicherung bräuchte dort eine eigene Reihenfolge). Für aniSearch gibt es nur die Sperre zwischen Workflows, keinen gemeinsamen Zähler der 403/423/429-Abbrüche.
