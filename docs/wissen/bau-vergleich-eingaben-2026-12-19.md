# Bau-Vergleich: was er mitmisst und was nicht (N-701, 19.12.2026)

Anlass: N-697 (TV-Folgennummern) schrieb ein eigenes Messskript, weil `node tools/bau-vergleich.mjs` „gleich“ meldete. Der Befund „Ersatz-Cache ohne TV-Sendungen“ stimmt nicht; die Ursache steht unten.

## Wo die Eingaben herkommen

- Der Bau läuft je Seite in einem Wegwerf-Baum (`baue` in `tools/bau-vergleich.mjs`). `data/` und `public/data/` stammen aus dem Commit der Basis, beim Kandidaten kommen seine eigenen Änderungen an `data/` dazu (`setzeDatenstand`, `tools/bau-vergleich-daten.mjs`).
- Dazu gehören `data/tv-programm.json`, `data/wikipedia-folgen.json`, `data/tmdb-folgen.json` und alle anderen Handdateien und Sammler-Ausgaben im Repo: beide Bauten erzeugen die TV-Termine und die Sendungszuordnung (`pipeline/bau/08-news-tv.ts`).
- Nur `data/cache/` liegt nicht im Repo. Der Ersatz-Cache (`schreibeErsatzCache`) schreibt daraus `anilist-by-id.json`, `anilist-media.json`, `dub-confidence.json` und mit `--katalog` den Katalog.
- Ob eine Cache-Datei für den Bau nötig ist, steht in `data/cache-register.json` (`bauBraucht`). Heute fehlt nur `anilist-katalog.json`; die Bauschritte dahinter laufen ohne `--katalog` leer (`pipeline/bau/nebendateien.ts`, `pipeline/bau/04-cr-sendeplaetze.ts`, Umzugs-Riegel, Eltern-Kanten).

## Was jetzt im Ergebnis steht

- `nicht mitgemessen: <Schritt> — <Datei> fehlt im Ersatz-Cache (…)`: am Anfang, bei „gleich“ und vor „VERSCHIEDEN“, für jede Datei mit `bauBraucht`, die der Ersatz nicht schreibt (`nichtMitgemessen`, `tools/bau-vergleich-eingaben.mjs`). Eine neue Cache-Datei mit `bauBraucht: true` im Register erscheint damit von selbst.
- `TV-Zuordnung (data/tv-programm.json, in beiden Bauten): N Termine, M mit Folgennummer aus der Liste`, bei Änderung mit Pfeil `a → b`. Gezählt aus `public/data/events.json` und `releases.json`: Fernsehtermine, und davon die mit `episode`, deren Release `folgenBelegt` trägt (`episodeCountAssumed` taugt nicht: `sichtungsZahl` setzt es bei jedem TV-Release).

## Grenzen: wann „gleich“ trotzdem stimmt

- Ein Umbau an einem Schreiber (`pipeline/fetch-*.ts`) ändert den Bau nicht, solange `data/` gleich bleibt: der Bau-Vergleich baut, er holt nichts.
- Eine Bedingung im Bau kann eine neue Liste wirkungslos machen. Beispiel Super Wings (Kennung 10012621): N-697 hängt TMDB-Folgen an die Wikipedia-Liste (275 statt 144 Einträge). Die Sendungen treffen dann Nummern bis über 264, aber `spaetereStaffel` (`pipeline/lib/tv-termine.ts`) lässt eine Nummernspanne nur zu, wenn sie in eine einzelne Staffel passt; sonst fällt der Titel auf das Durchzählen zurück (`mitWiki` falsch; gemessen mit einer Probezeile in `nummeriereGruppe`: 53 von 105 Sendungen treffen, `mitWiki` ist vor der Prüfung gegen `title.episodes` (52) wahr, danach falsch). Die TV-Zeile zeigt das ehrlich: keine Änderung. Ein eigenes Messskript, das `folgenListen` und die Zuordnung ohne diese Prüfung fährt, zeigt dagegen mehr Nummern, als im ausgelieferten Bestand ankommen (Bestand 19.12.2026: höchste Super-Wings-TV-Nummer 95, alle durchgezählt).
- Der Ersatz-Cache ist eine Nachbildung des Bestands (`description` leer, Dauer 24 min): Felder, die nur aus echten AniList-Antworten kommen, misst er nicht.
