<!-- titel: Patch Notes 09.12.: Texte -->
<!-- zweig: patchnotes/2026-12-09 -->

Täglicher Lauf des Patch-Notes-Autors für den 09.12.2026. Nur Sprache, Gewichtung und Einordnung; Zahlen, Namen und Termine bleiben. Nicht mergen ohne Prüfung, kein Auto-Merge.

## Geänderte Dateien (vorher → nachher)

- `data/patchnotes/faellige-folge-bestaetigt-uhrzeit.yaml`: „Fällige Folge zeigt, wann sie bestätigt wurde“ / „Crunchyroll, sobald wir die deutsche Folge sehen“ → „Fällige Crunchyroll-Folge: „bestätigt“ mit Uhrzeit“ / „Im Detail-Panel, sobald wir die deutsche Folge sehen“. Der Ort auf der Seite fehlte.
- `data/patchnotes/akibapass-vorschau-kostenlos-mit-deutsch.yaml`: „Akibapass-Vorschaufolgen als kostenlos und deutsch“ / „Banana Fish Folge 1, ohne Login“ → „Banana Fish: Folge 1 kostenlos auf Deutsch“ / „Vorschaufolge bei Akibapass, ohne Login“. Nutzen zuerst. Live geprüft: Banana Fish trägt den Akibapass-Weg mit Zugang kostenlos, nur Folge 1, Deutsch 1–1.
- `data/patchnotes/preisaktionen-im-disc-bereich.yaml`: „Laufende Shop-Aktionen im Disc-Bereich“ / „Bis wann, was reduziert ist, direkt zum Shop“ → „Preisaktionen von Shops erscheinen im Disc-Bereich“ / „Mit Enddatum und Link zum Shop, solange sie laufen“. Live ist `aktionen.json` leer (die einzige Aktion endete am 08.12. 23:59); der alte Text las sich, als liefe gerade eine.
- `data/patchnotes/ab-datum-an-der-pille.yaml`: „Startdatum steht oben an der Anbieter-Pille“ / „Banana Fish zeigt Netflix-Start und deutsche Disc“ → „Künftiger Start steht oben am Anbieter-Knopf“ / „Als „ab Datum“, solange Deutsch dort nicht belegt ist“. „Pille“ ist kein Wort der Seite. Das Beispiel entfällt: der Netflix-Start von Banana Fish steht für den 10.12., ab dann zeigt der Titel weder das Abzeichen noch den Disc-Satz (PR 6377: „Stream startet heute → kein Disc-Satz“).
- `data/patchnotes/folgen-je-staffel-statt-durchgezaehlt.yaml`: „Folgen zählen je Staffel, nicht durchgezählt“ / „Wistoria Staffel 2: „Fg. 1–12“ statt 24“ → „Folgen zählen je Staffel, nicht über Staffeln hinweg“ / „Wistoria: Wand and Sword Staffel 2: „Fg. 1–12“ statt „1–24““. Titel wörtlich, „statt 24“ war mehrdeutig (PR 6381 nennt „Fg. 1–24“ → „Fg. 1–12“). Live geprüft: 35 Termine tragen den Versatz, 12 davon bei Wistoria Staffel 2.
- `data/patchnotes/naechste-folge-und-kalender-an-der-pille.yaml`: „Nächste Folge steht direkt beim Anbieter“ / „Etwa „Fg. 24 ab 12.12.“; Kalenderknopf sitzt in der Pille“ → „Nächste Folge und Kalenderknopf direkt am Anbieter“ / „Das Band der Unterwelt bei Netflix: „Fg. 24 ab 12.12.““, dazu `highlight: true` (einziger Höhepunkt des Tages). Live geprüft: Netflix-Termin trägt Folge 24 am 12.12., belegt bis Folge 23.
- `data/patchnotes/tmdb-folgentitel-gegenprobe.yaml` (neu, aus dem Vorrat freigegeben) und `data/patchnotes/vorrat/tmdb-folgentitel-gegenprobe.yaml` (entfällt): „Deutsche Folgentitel für Baki, Bakugan und Oni“ / „Wo TMDB sie führt und die Folgenzahl stimmt“ → „Deutsche Folgentitel bei vier Serien vervollständigt“ / „Etwa Oni: Die Geschichte der Donnergöttin, alle vier Folgen“, Kategorie bugfix → feature. Probe des Vorrats erfüllt, im Repo (vor PR 6380 → main) und live: Baki (2) 23 → 24 von 24, Bakugan: Mechtanium Surge 44 → 46 von 46, Oni: Die Geschichte der Donnergöttin neu 4 von 4, Strike Witches: Operation Victory Arrow 0 → 3 von 3. „vier“ ist der Zuwachs dieses Merges. Der Eintrag trägt den Merge-Tag dieses PR.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-08 → 2026-12-09.

Einträge vom 03. bis 08.12. gelesen, unverändert (Stempel stand auf 08.12.).

## Vorrat (auf main 3, mit diesem PR 2)

- freigegeben: `tmdb-folgentitel-gegenprobe` (siehe oben).
- bleibt: `tv-folgennummern-aus-adn` (seit 04.12.). Probe nicht erfüllt: `public/data/releases.json` und `events.json` enthalten weder „Götterbote“ noch „Halbzeit für die Bats“.
- bleibt: `deutsche-sprachausgabe-erkannt` (seit 03.12.). In diesem Lauf nicht neu gemessen; der Vortag fand die fünf Meldungen der Probe nicht.

## Merges des Tages (37 PRs seit 08.12. 23:59 Berlin)

Mit eigenem Eintrag: 6323, 6371, 6376, 6377, 6381. Mit Vorrat: 6380 (jetzt freigegeben). Vortags-Texte: 6335.

Zu Recht keine:
- 6390: ändert nur die Zählung einer Betriebswarnung (64 → 3), die Liste selbst bleibt gleich.
- 6350, 6352: Vorsorge im Katalogabgleich, im Bestand 0 Folgen ohne Staffel- und Seriennamen.
- 6348, 6356: Anbieterzuordnung nur als ganzes Wort, laut Messung 0 Titel und kein Weg geändert.
- 6355, 6365: Datumsprüfung in Parsern, 0 Fälle im Bestand.
- 6366: Umbau, Ausgabe gleich.
- 6331, 6332, 6333, 6334, 6337, 6338, 6339, 6340, 6341, 6342, 6343, 6344, 6346, 6349, 6351, 6359: Tests und Mutationslisten.
- 6354, 6372, 6375, 6386, 6389, 6394: Doku, Kennzahlen, Betriebswerkzeug.

## Prüfung

Neun `pipeline/check-patchnotes*.ts` Exit 0, `node --test tools/patchnotes-*.test.mjs` 3 von 3 grün, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn. Der Titel-Check läuft nur in der PR-Kette.

## Offen

- „bestätigt hh:mm“ (6323) konnte ich live nicht ansehen: die Adresse des Dienstes, der die Sichtungen liefert, ist aus der Cloud-Sitzung nicht erreichbar. Der Eintrag bleibt wie vom PR behauptet.
- Der Skill `menschlich-schreiben` liegt nicht im Repo (`.claude/skills/menschlich-schreiben/` fehlt); gearbeitet nach `patchnotes-autor` und `kurze-texte-fuer-nutzer`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Bx77zrcRF3rwxWQD8Sjx47
