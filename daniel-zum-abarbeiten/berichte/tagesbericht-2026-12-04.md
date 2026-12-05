# Tagesbericht Freitag, 04.12.2026

Geschrieben am 05.12. Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-04 und 2026-12-03, Tagesgrenze Europe/Berlin), Inhalte aus den gemergten PRs (`gh pr list`, 03.12. 23:00Z bis 04.12. 23:00Z) und aus `lehren.md`.

## Was geschafft wurde

137 PRs gemergt, 89 davon von Hand (Zählung der Kennzahl). `gh pr list` liefert für dieselbe Grenze ebenfalls 137: 86 vom Personenkonto und 3 von `app/claude` (alle 89 auf `zug`), 36 Datenläufe der Daten-App auf `main` und 1 App-PR auf `zug` (5835, Patch Notes), 11 von `github-actions` (alle „chore(zug): Fahrt“ auf `main`). Personenkonto + `app/claude` = 89 stimmt mit der Kennzahl Hand überein, App + `github-actions` = 48 mit App.

**Sammelzug:** Alle 89 Hand-PRs liefen über `zug`; elf Fahrten brachten sie nach `main` (5841, 5858, 5872, 5888, 5904, 5929, 5939, 5942, 5953, 5958, 5962). Kein Hand-PR ging direkt auf `main`.

**Für Besucher**

- **Panel und Anzeige:** Filter-Punkt des Anbieters nutzt `--ak-gut` statt Hex (5830); Detailansicht lädt `franchises.json` erst nach `titles.json` beim Direktaufruf (5844); Laufstatus sofort aktuell, Ereignisse entprellt (5949).
- **Zuordnung und Daten:** TMDB-Platzhalterliste überschreibt die aniSearch-Folgenliste nicht mehr (5821); deutscher Titel Sinbad Movie 2 (5836); ADN-Folgentitel als letzter Rückfall für TV-Folgennummern, Eyeshield 21 (5838); Prime-Titel mit nur „nicht bei Prime“ wartet bis zum Termin-Datum, Chrono Crusade (5948); Joyn-Ablaufwarnung ohne ≈ (5920); Joyn-Fenster: Teilzuordnung der TV-Folgen, Dragon Ball von 0 auf 71 Fenster (5933); Kanal-Tabelle zählt nur eigene Einträge (5902); Kalender-Datei: DTSTAMP folgt der Bauzeit (5824).
- **Erweiterung:** Prime-Wiedervorlagen erneut meldbar, keine Rückkehr nach Reload (5934); Disney+ beantwortet fehlende offene Staffel, gemeldete Titel kommen nicht zurück (5950); Version zählt mit jeder Code-Änderung (5947).
- **News:** Patch Notes 04.12. (5835).

**Betrieb**

- **Daten-Detektiv:** Bekannt-Liste mit Grund und Ablauf, Wächter für tote Schlüssel (5825); DD-19 nimmt Aniverse-Kanal-Termine mit belegter Fassung aus (5822); DD-24 liest Handbelege (5864); `--neue-aufnehmen` mit Filter (5865); Wache 04.12., 9 Fehlalarme aufgenommen (5863); toter Schlüssel 129610 entfernt (5931); Treffertext von DD-12 nennt den Grund (5900); Tests der Regeln DD-04 bis DD-25 (5886, 5887, 5889, 5890, 5891, 5915); Ratsche für Regeln ohne Test (5897).
- **Test-Ratsche für `shared/`:** Etwa 30 PRs mit Tests und Mutationslisten für bisher ungetestete Exporte (u. a. 5840, 5843, 5846 bis 5848, 5852 bis 5856, 5859, 5860, 5866, 5867, 5870, 5871, 5875, 5881 bis 5883, 5885, 5898, 5899, 5905); Ratsche „ungetestete Exporte nur sinkend“ (5850) und Schalter `--woher` (5869).
- **Werkzeuge und Wächter:** Trailer-Prüfung meldet ein Video an Titeln verschiedener Werke (5827), Werk-Prüfung zählt Allerweltswörter nicht (5845), Label-Weg übergeht die Sperrliste nicht mehr (5884); `modul-umzug` läuft auch für `.mjs` (5828); Design-Klassen zählen Hex in Kommentaren nicht (5829); `mutationsanker --schieben` (5839); `wissen-pfade.mjs` meldet tote Pfade (5912); Sender-Wächter für den TV-Sammellauf (5928); Katalogstand höchstens 3 h alt beim Urteil (5922); Versionszähler holt Historie ohne abstürzenden Fetch (5956); feste Skripte für Merge und Neuschnitt-Push (5961); Vorprüfung nimmt Mutantenbeleg statt „rot an der Basis“ bei unverändertem Prüfling (5964); Deploy-Rot behoben, Ladeausfall-Test mit Browser-Weiche (5820).
- **Regeln und Hooks:** Jetzt-Dateien brauchen den Abschnitt „Permanent“ (5926); Jetzt-Zeile braucht Link (5946); OFFEN-Prüfung am Mockup-Rückfall entfernt (5938); Worktree-Abbau ignoriert erzeugbare Reste (5927); Skill zum-ende-kommen (5831); Bauer-Regeln korrigiert (5901).
- **Umbau:** `check-crunchyroll-zuordnung` in Fallmodule zerlegt (5826).
- **Doku:** veraltete Stellen und Pfade nachgezogen (5823, 5851, 5873, 5874, 5914), Detektiv-Befunde (5857, 5895, 5903, 5908), Joyn-Fenster-Lücke gemessen (5925), Wache-Auswertung 04.12. (5943), Status Bestandsbau rot (5940).

## Wo es Probleme gab

- **Bestandsbau 5,5 h rot (Vortag 1,08 h):** Die Ursache ist nicht belegt. Belegt ist nur, dass PR 5940 („Bestandsbau rot 04.12. eintragen“, Aufgabe zu Issue 5935) den Fehler als „Wiederholung des Fehlers aus Lauf 47353377242, kein Codefehler“ bezeichnet. Eine Abfrage der Läufe im Fenster mit `gh run list` (Limit 300) zeigt „Bestand — zusammenführen und bauen“ überwiegend als `skipped` oder `success`, die rote Zeit ließ sich daraus nicht herleiten (die Liste war durch das Limit abgeschnitten).
- **5 Reverts, 5 Sammler-Rückstände:** Belegt sind fünf Commits „chore(data): Sammler-Stand zurückgenommen“ auf `origin/main` im Fenster (30cdcd21 05:21Z, 3499b61a 14:57Z, fd51bfff 15:40Z, 816f47b7 16:44Z, 813699df 17:36Z); das stimmt mit Reverts 5 und Sammler-Rückstand 5 überein. Warum jeweils zurückgenommen wurde, ist nicht belegt. Die Wache-Auswertung (5943) nennt die 28 fehlenden TV-Termine nach der Rücknahme fd51bfff „plausibel“, aber nicht nachgestellt, und die Quarantäne des Titels 8964 (folgen-vor-start, Q6bc) als bekannt, ohne Codefehler.
- **Rote Läufe 41 (Vortag 30):** Ursachen nicht aufgeschlüsselt. Rote Läufe aus `gh run list` im sichtbaren Ausschnitt: „Erweiterung — Version zählen“ (18:10Z; Folge: 5947, 5956), „PR-Prüfkette“ (20:20Z), „Wache — Wecker“ (22:41Z) und drei Mutationsproben (17:34Z, 22:49Z, 22:54Z). Das sind sechs von 41, die übrigen sind nicht belegt.
- **Lehren des Tages (3, stimmt mit den drei Einträgen vom 04.12. in `lehren.md` überein):** Wiedervorlage ließ sich nicht melden, lokale Brücke täuschte „erledigt“ vor (5934: Eine Seite gilt nur als durchgegangen, wenn wirklich gesendet wurde). Cloud-Auftrag auf eine nicht versionierte Datei (`mockups/index.html`): vorher `git ls-files` prüfen, nicht versioniertes geht nur lokal (5938). Gesperrter Sammelbefehl nahm den Commit mit (5961): nach einer Hook-Sperre gilt der ganze Aufruf als nicht gelaufen, also `git log -1` vor dem Wiederholen.
- **Kette langsamer:** Median Bau 18,6 min (Vortag 14,94), Kette 8,56 min (7,5), grüne Kette bis Merge 0,78 h (0,11 h); Ursache nicht untersucht, vermutlich die höhere Last bei 137 Merges (nicht gemessen).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 03.12. | 04.12. |
|---|---|---|
| Merges (Hand / App) | 72 (28 / 44) | 137 (89 / 48) |
| Story-Punkte | 76 | 265 |
| Prüfer: Freigabe in Runde 1 | 81,5 % (27 PRs) | 83,1 % (89 PRs) |
| Nachbesserungen je PR | 0,22 | 0,18 |
| Median offen bis Merge (Hand) | 0,49 h | 1,26 h |
| Median grüne Kette bis Merge (Hand) | 0,11 h | 0,78 h |
| Lehren | 10 | 3 |
| Rote Läufe | 30 | 41 |
| Bestandsbau rot | 1,08 h | 5,5 h |
| Reverts | 2 | 5 |
| Median Bau / Kette | 14,94 / 7,5 min | 18,6 / 8,56 min |
| titles.json (gzip) | 847,9 KB | 849,5 KB |
| Offene PRs (Stau) | 11 (ältester 0,3 h, keiner über 24 h) | 5 (ältester 0,2 h, keiner über 24 h) |

**Auffällig:** Viele Merges (137, davon 89 von Hand; höchster Wert der Zeilen 01.–04.12. in `tage.jsonl`: 109 am 01.12.) und Story-Punkte (265, mehr als das Dreifache des Vortags), überwiegend Tests und Werkzeuge. Dagegen 5,5 h roter Bestandsbau (der höchste Wert der Tage 01.–04.12.), fünf Reverts und 41 rote Läufe. Lehren fielen von 10 auf 3. `titles.json` wuchs um 1,6 KB gzip.

## Schreiblast (Wache gegen Tagesbudget)

Je Identität, Tag 04.12. Budget aus `tools/tageskennzahlen-schreiblast.mjs` (BUDGET; Wache: WARNUNG ab Budget, ALARM über dem Doppelten).

| Identität | Läufe | PRs | Kommentare | Commits | Dispatches |
|---|---|---|---|---|---|
| Personenkonto | 740 | 82 | 160 | 110 | 135 |
| Daten-App | 1225 | 38 | 1 | 37 | 409 |
| github-actions[bot] | 292 | 12 | 250 | 34 | 280 |
| claude[bot] | 14 | 3 | 6 | 3 | 0 |
| **Summe** | 1454 (Gesamtzahl) | 135 | 417 | 184 | 824 |
| **Budget** | 500 | 20 | 80 | 30 | – |
| Vortag 03.12. | nicht erfasst | nicht erfasst | nicht erfasst | nicht erfasst | nicht erfasst |

Alle vier Größen liegen über dem Doppelten des Budgets (ALARM-Bereich): Läufe 1454/500, PRs 135/20, Kommentare 417/80, Commits 184/30. Der Vortag hat in `tage.jsonl` keinen Schreiblast-Block, ein Vergleich ist deshalb nicht möglich; gegenüber 02.12. (Läufe 929, PRs 90, Kommentare 184, Commits 121) liegen alle Werte höher. Die Läufe-Zellen ergeben zusammen 2271; die Kennzahl nimmt die Gesamtzahl 1454, weil ein Lauf bei zwei Konten zählen kann. Die PR-Summe 135 weicht von den 137 gemergten PRs ab (Zählweise nicht geprüft). Die 250 Kommentare von `github-actions[bot]` sind die größte Einzelzahl der Kommentare; woher sie kommen, ist nicht belegt.
