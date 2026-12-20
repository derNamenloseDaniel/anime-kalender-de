### bauer: Kennung K4

- [B72.1] **K4 Bilanz:** Eine Bilanz nennt das Feld, aus dem sie stammt; der Bauer öffnet es vorher und liest es an einem Eintrag gegen (PR 3567 R1, 12.11.2026: falsche Zielmenge gelesen, Korrektur in R2).
- [B72.2] Wirkung vor dem Merge am echten Bestand messen (`tools/bau-vergleich.mjs` mit zwei festen Hashes, bei Änderungen am Katalogpfad mit `--katalog` (sonst läuft er nicht mit, 2595), nie gegen wanderndes `origin/main`; Langläufer als `run_in_background` mit Log): Gesamtheit der Quelle statt Stichprobe, Verluste (Felder, Wege, `kanal`, `platformUrl`, `dub`), Folgewirkung späterer Phasen und jede Anzeigestelle derselben Aussage (Kachel, Panel, Pille, Folgenflagge) zählen und mit einer Bestandsprüfung gegeneinander halten; Kurations-PR: abgeleitete Änderungen nennen, bei jeder Umhängung von Wegen/Seiten/Belegen das News-Delta je Titel (`news.json` Kandidat gegen Basis) als Pflichtzeile — eine Umhängung erzeugte „neu“-Meldungen mit Bautag (2428, 30.10.2026); Prime-Kanäle per Simulation auf `public/data`; vor dem PR die Wirklichkeitsprobe des Prüfers selbst fahren (Hook gegen echte Befehlshistorie, Budget gegen echte Abrufe, Hash am `dist/`).
- [B72.3] Fix für roten Bau: Test mit dem roten Zustand durch die echten Bau-Funktionen.
- [B72.4] Kein lokaler `data:build` als Beleg.
- [B72.5] Jede Zahl im PR nennt ihren Datenstand (Hash) und den Skriptaufruf, der sie erzeugt (Bauer 1948, 24.10.2026: 1.042 ohne Stand gegen 17 auf main).
- [B72.6] Eine Zuordnung allein über Nummern bekommt einen Fall mit vertauschter Reihenfolge, z.
- [B72.7] B. eine Anthologie (Prüfer 1950: Halo Legends bekäme falsche Titel).
- [B72.8] Bei einer neuen Datenregel die genannten Fälle zuerst von Hand gegen die vorhandenen Sperren rechnen (Welle, `removed`, schon gesetztes Feld), erst dann bauen (24.10.2026: Regel gebaut, 0 Fälle frei).
- [B72.9] Gibt eine neue Zuordnung einem Titel `dub` oder einen Weg, vor dem Push die Saisonwächter aus `check:bestand` fahren (`pipeline/check-saison-deutsch-bestand.ts`): Synchro ohne Termin fällt auf „Kommt noch“ und macht den Bestand rot (2509, 31.10.2026).

### bauer: Kennung K5

- [B73] **K5 Wächter:** Prüfe das geparste Dokument oder den Syntaxbaum, nie Text per Regex; fixiere die ganze Struktur (Schrittliste und Position, genau ein Schritt mit Seiteneffekt, Skript-Aufruf als eigener Prozess samt Job-`if`/`continue-on-error`, `env`/`shell`/`with`/`defaults`, Job-Liste); sicherheitskritischer Workflow: ganzes Dokument gegen Schnappschuss; Ausnahmen behalten ihre `${{ }}`-Ausdrücke. Bindungs-/Syntaxbaum-Wächter: `const`, Lage, „Kette danach“, „zweite Bindung“, jede `&&`-Hälfte einzeln. Spur-/Hook-Wächter scheitern geschlossen (Sonden: Worker-Thread, `cpSync`, Unterprozess, Stream). Exit-Code als eigener Prozess testen (`return 1`→`0`, `process.exit(main())`→`main()`), Zusicherungen auf der Zeile (`/^…/m`), Testlauf-Bedingung über Exit-Code; nenne übersprungene Zahlen, Alter des Befunds gegen die Quelle, binde Parser an die Formatzeile des Erzeugers und teste am echten Rot-Fall; Vollständigkeitssperre bei Mehr-Schritt-Werkzeugen; Pixel-Wächter mit Referenzfarbe aus unbeteiligter Zeile, Rundung und echte Leistenhöhe als Eingabe; Workflow-Schritt mit Rückfall oder `continue-on-error` schreibt die Rohausgabe ins Schrittlog, eine Zurückhaltung wegen offenem PR/Issue hat eine Ablauffrist.

### bauer: Kennung K5b

- [B74] **K5b Schutzbedingung entfernen (24.10.2026, 1907):** Fällt eine Bedingung weg (z. B. `!vollstaendig`), erst Kommentare und Tests nach ihrem Anlassfall greppen (Mahouka) und je Anlass einen Lauffall behalten oder neu schreiben; veraltete Kommentare im selben Commit umschreiben.

### bauer: Kennung K6

- [B75] **K6 Zeit:** Zeitabhängiges im Test relativ zur Frist-Konstante oder mit festgesetzter Uhr, zusätzlich mit wanderndem Datum (heute … +14 Tage) gegen den Bestand; Fälle 00:30 Berlin (UTC ≠ Berlin), Jahreswechsel, leer/Vergangenheit/Zukunft. Jede Drossel oder Frist bekommt den Test „sichtbar spätestens nach X“, der ohne Fix rot ist; Entscheidungsfunktionen über Zustände (Lauf-`conclusion`) testen jeden Wert einmal jenseits der Wartezeit, Grenztests genau an, eins drüber und deutlich drüber; Meldungstext derselben `schluessel` vor und nach Schließen des Falls.
