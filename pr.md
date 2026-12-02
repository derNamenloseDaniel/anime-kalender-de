<!-- titel: Patch Notes 03.12.: Texte (Einträge vom 02.12.) -->
<!-- zweig: patchnotes/2026-12-02 -->
Täglicher Lauf des Patch-Notes-Autors für den 02.12.2026. Geprüft gegen main und live (beide Bestand 02.12. 21:12 UTC, Bundle `index-Cu2Ji0Ft.js`). Stempel 2026-12-01 → 2026-12-02. Nicht mergen, die Hauptsitzung prüft.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/synchro-angekuendigt-ohne-termin.yaml`: neu `highlight: true`, einziger Höhepunkt des Tages. Text, Untertitel und Link gleich. Live: `news.json` trägt 4 Meldungen „Synchro angekündigt“ ohne Tag (Petals of Reincarnation, Dusk Beyond the End of the World, Farming Life in Another World Teil 2, Girls und Panzer: Saishuushou 5), der Wortlaut „Synchro angekündigt · …“ steht im Live-Bundle.
- `data/patchnotes/netflix-uhrzeit-in-der-startwoche.yaml`: „Netflix-Eigenproduktionen zeigen in der Woche wieder ihre Uhrzeit“ (ohne Untertitel) → „Netflix-Eigenproduktionen zeigen wieder ihre Uhrzeit“ / „In der Wochenansicht der Startwoche, geschätzt mit ≈“. „In der Woche“ las sich wie „werktags“. Live: `woche-kacheln.json` trägt `netflixOriginal` wieder.
- `data/patchnotes/karte-zeigt-geschaetzte-folgentage-mit-ungefaehrzeichen.yaml`: „Geschätzte Folgentage tragen ≈ auf der Karte“ / „Auch bei Disc-Terminen, die „im Handel“ stehen“ → „Geschätzte Folgentage tragen ≈ auf der Kalenderkarte“ / „Steht vor der Folge, auch bei Disc-Terminen“ (Wort der Seite wie im Eintrag vom 01.12.; der Untertitel sagt, wo das Zeichen steht).
- `data/patchnotes/premiere-marke-besser-lesbar.yaml`: Untertitel „Dunkle Schrift auf der Akzentfarbe, in beiden Themen“ → „Dunkle statt weißer Schrift, im hellen und dunklen Modus“ („Akzentfarbe“ und „Themen“ sind Wörter aus dem Code). Text gleich.
- `data/patchnotes/devil-may-cry-staffel-2-deutsch-belegt.yaml`: „Devil May Cry Staffel 2 mit deutscher Synchro“ / „Deutsche Synchro bei Netflix bestätigt“ → „Devil May Cry: Staffel 2 mit deutscher Synchro“ / „Bei Netflix, mit Quelle belegt“ (Titel wörtlich wie `titleDe`, der Untertitel wiederholte den Text). Kategorie bugfix → feature (neuer Beleg, kein Fehler). Live: `dubConfidence` normal → very-high, Termin trägt die Quelle.
- `data/patchnotes/saint-seiya-krieger-des-zodiac-deutscher-name.yaml`: Kategorie bugfix → feature (neuer deutscher Titel, wie der Cat’s-Eye-Eintrag desselben Tages). Text gleich. Live: 102427 trägt „Saint Seiya: Die Krieger des Zodiac“.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-01 → 2026-12-02.

Unverändert nach Prüfung: `cats-eye-staffel-2-deutscher-titel` (146310 trägt live „Cat’s Eye – Ein Supertrio“), `the-mighty-nein-staffel-2-reiter` (live `folgen/-219080.json` mit `s: [[1,1,8],[2,9,16]]`), `favoriten-gleichen-sich-zwischen-geraeten-ab` (laut PR 5714 am Gerätepaar gemessen, hier nicht nachmessbar), dazu die drei Einträge aus dem Lauf von gestern (`banner-sonic-x-cats-eye-staffel-2`, `deutsche-folgentitel-fuer-zwei-weitere-serien`, `fish-man-island-saga-stream-angebot`).

## Neuer Eintrag

- `data/patchnotes/sprecher-nebenrollen-von-anisearch.yaml` (aus dem Vorrat, zu PR 5650): vorher „Mehr deutsche Sprecher bei Nebenrollen“ / „27 Titel zeigen jetzt ihre deutsche Besetzung“, bugfix → „27 weitere Titel zeigen ihre deutschen Stimmen“ / „Etwa Super Cube mit 33 Rollen, im Detail-Panel“, feature. Probe aus `wartetAuf` erfüllt: `node tools/maengel.mjs` zeigt `sprecher` 220 offen (vorher 247). Gezählt an `titles.json`: `hasVoices` 2645 (Bestand 01.12. 23:19 UTC) → 2672, 27 dazu, 0 weg; live ebenfalls 2672. „27“ ist der Zuwachs. Super Cube (166442): `voices`-Datei mit 33 Rollen, live gleich. „Deutsche Stimmen“ ist die Überschrift der Seite. Die Datei trägt kein `datum`, ihr Tag wird der Merge-Tag.

## Vorrat 2 → 1

- gelöscht, weil freigegeben: `data/patchnotes/vorrat/sprecher-nebenrollen-von-anisearch.yaml`.
- bleibt: `hintergrundbild-ohne-japanische-schrift`. Die Mängelzahl ist erfüllt (`bild-fremdsprachig` 337 offen, Schwelle unter 509), aber `wartetAuf` verlangt die Zahl der ersetzten Hintergrundbilder aus dem Bauprotokoll, und das liegt hier nicht vor (`bannerVon` zählt nur Übernahmen aus der Reihe, nicht den TMDB-Ersatz). Der Eintrag wartet seit 26.11.

## Merges des Tages ohne Eintrag (48 PRs gesichtet)

- 5650: Vorrat freigegeben (siehe oben).
- 5707: Eintrag war da (`cats-eye-staffel-2-deutscher-titel`), obwohl der PR-Text „keine“ sagt; der Ranma-Teil ändert nur das Mängel-Register.
- 5665, 5666: zu Recht keine, weil nur das Laufzeitende von Katalogterminen beendeter Reihen wandert (Nippon Sangoku, Shiboyugi, Akane-banashi); der Status bleibt „abgeschlossen“.
- 5669: zu Recht keine, weil die Wirkung (ein Folgentitel, 271 → 270) erst nach dem Wochenabruf kommt und kaum auffällt; kein Vorrat-Entwurf.
- 5657, 5660, 5661: zu Recht keine, weil Beleg-Suche und Bau-Warnungen, laut PR 0 Termine und 0 Titel geändert.
- 5648, 5667, 5674, 5677: zu Recht keine, weil Farbklassen auf Tokens; die PR-Texte nennen Nuancen bzw. pixelgleich, nicht einzeln nachgemessen. Der sichtbare Fall (5676) hat seinen Eintrag.
- 5651, 5653, 5655, 5656, 5658, 5659, 5664, 5668, 5670, 5671, 5673, 5678, 5679, 5681, 5684, 5719, 5728, 5734, 5736: zu Recht keine, weil Werkzeug, Tests, Umbau, Worker-Wache.
- 5675, 5702, 5704, 5708, 5712, 5721, 5735: zu Recht keine, weil Doku, Regeln, Agenten-Dateien.
- 5654, 5690, 5714: Patch-Notes-Pflege selbst.
- 5649, 5676, 5706, 5709, 5710, 5720, 5732: bringen ihren Eintrag mit.

## Befunde

- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo (`.claude/skills/menschlich-schreiben/` fehlt), gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.
- `banner-sonic-x-cats-eye-staffel-2` nennt im Untertitel „Cat's Eye Staffel 2“; der Titel heißt seit PR 5707 „Cat’s Eye – Ein Supertrio“ (wie Staffel 1). Nicht geändert, weil der Name ohne Staffelzusatz den Eintrag unklar machte.

## Geprüft

Acht `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` fährt die PR-Kette.
