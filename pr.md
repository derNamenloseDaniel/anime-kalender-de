<!-- titel: Patch Notes 08.12.: Texte (Einträge vom 07.12.) -->
<!-- zweig: patchnotes/2026-12-07 -->
Täglicher Lauf des Patch-Notes-Autors für den 07.12.2026. Geprüft gegen main (Bestand 07.12. 22:30 UTC) und live (`meta.json` mit demselben Bestand, Bundle `index-BoOKfI61.js`). Stempel 2026-12-06 → 2026-12-07. Nicht mergen, die Hauptsitzung prüft.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/verpasst-reiter.yaml`: Text unverändert („„Verpasst?“ zeigt, was du noch nicht gesehen hast“), Untertitel „Erschienene Folgen, Kinofilme und TV-Termine deiner Favoriten auf einen Blick“ → „Neuer Reiter: erschienene Folgen, Kinofilme und TV-Termine deiner Favoriten“. Der Ort fehlte, „auf einen Blick“ trug nichts. Bleibt der einzige Höhepunkt des Tages. Live: „Verpasst?“ im Bundle.
- `data/patchnotes/verpasst-link-mit-eigener-vorschau.yaml`: Text unverändert („Geteilter „Verpasst?“-Link zeigt die passende Vorschau“), Untertitel „Adresse anime-kalender.de/verpasst/ statt der Startseite“ → „Vorher erschien beim Teilen die Startseite; neue Adresse: anime-kalender.de/verpasst/“. Der alte Untertitel ließ offen, was an der Startseite falsch war. Live: `/verpasst/` antwortet 200 mit `og:title` „Verpasst? – Anime-Kalender DE“ und eigenem `og:url`.
- `data/patchnotes/jojo-steel-ball-run-etappen-4-bis-6-im-kalender.yaml`: „JoJo Steel Ball Run 4–6 mit Teaser“ → „JoJo Steel Ball Run 4–6: Teaser und Handlung“, Untertitel unverändert („Netflix-Start am 25.06.2027, deutsche Fassung noch offen“). Nimmt den Vorratseintrag auf (nächster Punkt). Main und live: Titel 220622 in `titles.json` mit Trailer `13wjnh_3gx8` und Ankündigung Netflix ab 25.06.2027, Synchro offen; Termin `steel-ball-run-4th-6th-stage` in `releases.json` (main); nicht mehr in `ohne-synchro.json` (main).
- `data/patchnotes/vorrat/jojo-steel-ball-run-etappen-4-bis-6-handlung.yaml`: gelöscht und in den Eintrag darüber gebündelt, damit derselbe Titel am selben Tag nicht zweimal steht. Wortlaut des Vorrats: „JoJo Steel Ball Run: Etappen 4–6 mit Handlung“ / „Bisher stand dort die Handlung der Etappen 2 und 3“. Wortlaut des Tageseintrags vorher: „JoJo Steel Ball Run 4–6 mit Teaser“ / „Netflix-Start am 25.06.2027, deutsche Fassung noch offen“. Die beiden sagen nicht dasselbe, deshalb steht die Handlung jetzt im Text des Tageseintrags; der Satz zu den Etappen 2 und 3 entfällt. Wirkung da: `public/data/synopses/14.json` trägt für 220622 den deutschen Text, der mit „Etappen vier bis sechs“ beginnt, live steht derselbe Textanfang in `synopses/27.json`. Das Feld heißt dort `de`, nicht `eigen`, wie die Probe es erwartete.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-06 → 2026-12-07.

## Vorrat (3 → 2)

- aufgelöst: `jojo-steel-ball-run-etappen-4-bis-6-handlung` (siehe oben).
- bleibt: `tv-folgennummern-aus-adn` (seit 04.12.). Probe nicht erfüllt: `auto-15-tv-prosieben-maxx` in `public/data/releases.json` enthält weder „Götterbote“ noch „Halbzeit für die Bats“.
- bleibt: `deutsche-sprachausgabe-erkannt` (seit 03.12.). Probe heute nicht belastbar nachgemessen: Meine Suche in `data/proposals/anime2you.json` fand nur eine Meldung mit dem Sprachmuster (vom 09.09., `dub: ja`), keine vom 01.12.; der Vortagslauf nannte zwei. Die fünf Meldungen der Probe habe ich nicht gefunden.

## Merges des Tages (39 PRs gesichtet, ohne den Vortagslauf 6199)

- 6256, 6276, 6186: bringen ihren Eintrag mit.
- 6224: zu Recht keiner, weil Browser-Ergänzung für den Betreiber (Prime-Liste, Wiedervorlage); `shared/nein-wiedervorlage.ts` ändert laut PR-Text nur den Satz dort.
- 6267: zu Recht keiner, weil nur der Bestandsbau wieder grün wird (PSYREN, Schätzung trotz Katalog).
- 6194: zu Recht keiner, weil der Datenlauf nur Kennungen vorab holt; die sichtbare Folge (JoJo 4–6 im Bestand) nennt der Eintrag aus 6186.
- 6265: zu Recht keiner, weil `shared/weckplan.ts` zum Zugbetrieb gehört (nach Commit-Text und Dateiliste).
- 6252, 6255: zu Recht keiner, weil unter `data/` nur Pfade in Kommentaren und das Zugangsregister wechseln (Diff gelesen).
- übrige 30 (Tests, Doku, Werkzeuge, CI, Status): zu Recht keiner. Per Skript je Merge-Commit die Pfade gelesen; keiner ändert `web/src/`, `shared/`, `data/` oder `public/data/`.

## Befunde

- Durch einen Sammellauf (kein Merge) kam ein Termin dazu, ohne Eintrag: The Detective Is Already Dead Staffel 2 bei Prime Video (`auto-152677-primevideo`, 07.10.2026). Nicht an der Quelle gegengelesen, deshalb nicht aufgenommen.
- Der Trailer zu JoJo 4–6 trägt im Bestand `sprache: ja`; PR 6186 nennt Kanal und Sprache selbst ungeprüft. Der Eintrag sagt deshalb nur „Teaser“.
- Die eigene Handlung zu 220622 sagt „jeden Freitag“; PR 6186 nennt als belegt nur Starttag und Folgenzahl. Nicht geändert, weil der Text nicht zu den Patch Notes gehört.
- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo; gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.

## Geprüft

Neun `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0, `pipeline/patchnotes-vorrat.ts liste`: 2 im Vorrat, 0 länger als 7 Tage. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn.
