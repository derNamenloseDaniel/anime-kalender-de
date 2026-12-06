<!-- titel: Patch Notes 07.12.: Texte (Einträge vom 06.12.) -->
<!-- zweig: patchnotes/2026-12-06 -->
Täglicher Lauf des Patch-Notes-Autors für den 06.12.2026. Geprüft gegen main (Bestand 06.12. 22:29 UTC) und live (`meta.json` mit demselben Bestand, Bundle `index-uR84X-0W.js`). Stempel 2026-12-05 → 2026-12-06. Nicht mergen, die Hauptsitzung prüft.

## Neuer Eintrag (ergänzt)

PR 6127 nannte keinen Eintrag, weil die Wirkung erst mit dem Bau kommt. Der Bau ist da: `releases.json` 975 → 992, darunter 14 neue Disc-Termine mit Kennung `auto-a2y-…`, main und live gleich.

- `data/patchnotes/horimiya-und-mashle-gesamtausgaben-am-05-02-2027.yaml` (neu): „Horimiya erscheint am 05.02.2027 auf DVD und Blu-ray“ / „Ebenso Mashle: Magic and Muscles, beide als Gesamtausgabe“. Am Quellartikel gegengelesen (Tabelle: beide „Staffel 1 (Gesamtausgabe mit Sammelschuber)“, 05.02., DVD & Blu-ray; Fließtext: „für Februar 2027 geplant“). Beide Titel hatten vorher keinen Disc-Termin. Die übrigen zwölf neuen Disc-Termine stehen nicht im Eintrag, weil mehrere davon neben älteren Terminen desselben Titels stehen (siehe Befunde). Kein Feld `datum`, der Eintrag trägt den Merge-Tag.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/start-ohne-deutsche-fassung-mit-quelle.yaml`: „Synchro erwartet, wenn die Vorstaffel dort deutsch lief“ / „Im Panel, in den News und im Kalender, mit Quelle“ → „Starttag mit Quelle, auch ohne angekündigte Synchro“ / „Etwa JoJo Staffel 8: Netflix ab 25.06.2027, Synchro erwartet“. Der alte Text nannte die Regel, nicht den Gewinn. „Im Kalender“ ist gestrichen: Kein Termin im Bestand trägt `sprache: erwartet` (0 in `releases.json` und `events.json`), laut PR 6180 bekommen nur Bestandstitel einen. Live belegt: Meldung „synchro-erwartet“ zum 25.06.2027 in `news.json`, `ankuendigung.erwartet` am Titel 220622, beide Wortlaute im Bundle.
- `data/patchnotes/kuenftiger-reihenteil-gestrichelt.yaml`: „Noch nicht erschienene Staffeln sind gestrichelt“ / „Im Detail-Panel, z. B. JoJo Staffel 8“ → „Kommende Staffeln erkennst du am gestrichelten Rand“ / unverändert. Live: Text „gestrichelt = noch nicht erschienen“ im Bundle.
- `data/patchnotes/kalenderknopf-bei-allen-disc-ausgaben.yaml`: „Kalenderknopf jetzt bei allen kommenden Disc-Ausgaben“ / „Auch Steelcase und Limited Editions mit Termin von aniSearch“ → „Kommende Disc-Ausgaben einzeln in den Kalender übernehmen“ / unverändert. Der Knopf heißt auf der Seite „In den Kalender übernehmen“; „alle“ stimmte nicht ganz, Ausgaben mit bloßem Monat bekommen laut PR 6157 keinen.
- `data/patchnotes/gekuerzte-titel-zeigen-den-ganzen-namen.yaml`: Text unverändert, neu der Untertitel „Auf den Karten in Kalender, Datenbank und Saison“ (der Ort fehlte; Stellen laut PR 6138 und 6161).
- `data/patchnotes/statusseite-gesperrte-quelle-blocker.yaml`: „Gesperrte Quellen erscheinen als Blocker“ / „Statusseite: tv.de seit Wochen gesperrt, jetzt sichtbar“ → gelöscht. Besucher sehen davon nichts: In `web/src/` liest keine Stelle `blocker.json`, und die Datei ist live leer (`erzeugtAm` 30.09.2026, `eintraege: []`).
- `data/patchnotes/jojo-steel-ball-run-etappen-4-bis-6-handlung.yaml` → `data/patchnotes/vorrat/jojo-steel-ball-run-etappen-4-bis-6-handlung.yaml` (Text und Untertitel unverändert, dazu `wartetAuf` mit Probe und `seit: '2026-12-06'`). Der Text ist nicht live: `public/data/synopses/` hat keinen Eintrag für 220622, und kein Titel aus `ohne-synchro.json` hat einen (0 von 17806). Der Bau bindet eigene Texte nur für Titel aus `titles.json` ein.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-05 → 2026-12-06.

Unverändert nach Prüfung: `neu-bei-fahne-bleibt-einzeilig`, `filmtermine-im-fernsehen-bis-weihnachten` (einziger Höhepunkt des Tages; die zehn Termine stehen weiter im Bestand), `heidi-und-wickie-ab-15-12-bei-rtl-plus` (beide Titel am 15.12. bei RTL+ im Bestand).

## Vorrat (2 → 3)

- neu: `jojo-steel-ball-run-etappen-4-bis-6-handlung` (siehe oben).
- bleibt: `tv-folgennummern-aus-adn` (seit 04.12.). Probe nicht erfüllt: `auto-15-tv-prosieben-maxx` in `public/data/releases.json` enthält weder „Götterbote“ noch „Halbzeit für die Bats“.
- bleibt: `deutsche-sprachausgabe-erkannt` (seit 03.12.). Probe nicht erfüllt: in `data/proposals/anime2you.json` tragen zwei Meldungen das Sprachmuster, eine davon weiter `unklar`.

## Merges des Tages (63 PRs gesichtet)

- 6180, 6163, 6157, 6155, 6152, 6138, 6077: bringen ihren Eintrag mit. 6141: Patch-Notes-Pflege selbst.
- 6127: ergänzt (siehe oben).
- 6159: zu Recht kein eigener, weil der Eintrag aus 6180 denselben Netflix-Start nennt.
- 6161: zu Recht keiner, weil nur die Gestalt des Hinweises wechselt; der Eintrag aus 6138 gilt weiter.
- 6158: zu Recht keiner, weil ein einzelner Titel betroffen ist (A Certain Scientific Railgun S verliert laut PR-Text den deutschen Haken bei Prime) und der gerade nicht läuft.
- 6112: zu Recht keiner, weil nur der Bestandsbau wieder grün wird.
- 6167, 6075, 6086, 6083, 6078, 6095, 6093, 6080: zu Recht keiner, weil Belegläufe, Zuordnung und Warnungen ohne geänderte Anzeige (nach PR-Text und Dateiliste, nicht jeder Diff gelesen).
- 6175, 6172: zu Recht keiner, weil unter `data/` nur Pfade in Kommentaren und das Zugangsregister wechseln (Diff gelesen).
- 6173, 6156: zu Recht keiner, weil Browser-Ergänzung für den Betreiber.
- übrige 38 (Doku, Berichte, Tests, Werkzeuge, CI, Kennzahlen): zu Recht keiner. Nach Titel und Dateiliste gesichtet; keiner ändert `web/src/`, `shared/`, `data/` oder `public/data/`.

## Befunde

- **Blocker erreichen keine Anzeige.** PR 6077 rechnet mit sechs Blockern aus Quellen, live steht eine leere `blocker.json` vom 30.09.2026, und `web/src/` zeigt die Datei nirgends. Ob eine Statusseite geplant ist oder entfernt wurde, habe ich nicht geklärt.
- **Eigene Handlung für Katalogtitel wird nicht gebaut.** Der Text zu 220622 aus PR 6163 steht in `data/handlung-eigen.yaml`, kommt aber nicht in den Bestand; das Panel zeigt dort weiter den Ersatz aus der Reihe.
- **Disc-Termine doppelt oder widersprüchlich**, wie gestern gemeldet und seit dem Bau nach PR 6127 mehr: Sakamoto Days trägt 04.12. und 11.12. (automatisch) neben Vol. 1 am 18.12. (gestern 11.12.); Bocchi the Rock! 04.12., 18.12. und 15.01.2027 (automatisch) neben den drei Volumes; My Love Story with Yamada-kun at Lv999 06.11. und 05.02.2027 (automatisch) neben den drei Volumes. Beleg: `public/data/releases.json`, Kennungen `auto-a2y-<Titel>-disc-<Tag>`. Nicht behoben.
- Durch Sammelläufe (kein Merge) kamen heute drei Stream-Termine dazu, ohne Eintrag: Suzume bei Disney+ (01.12., geschätzt), Overlord: The Sacred Kingdom und Wolf Girl & Black Prince bei Aniverse. Nicht an der Quelle gegengelesen, deshalb nicht aufgenommen.
- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo; gelesen wurden `patchnotes-autor`, `kurze-texte-fuer-nutzer` und das Blatt `kommunikation/texte-und-links`.

## Geprüft

Neun `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0, `pipeline/patchnotes-vorrat.ts liste`: 3 im Vorrat, 0 länger als 7 Tage. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn.
