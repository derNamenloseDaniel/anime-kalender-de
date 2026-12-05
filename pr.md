<!-- titel: Patch Notes 06.12.: Texte (Einträge vom 05.12.) -->
<!-- zweig: patchnotes/2026-12-05 -->
Täglicher Lauf des Patch-Notes-Autors für den 05.12.2026. Geprüft gegen main (Kopf e2a708021, Bestand 05.12. 22:30 UTC) und live (`meta.json` mit demselben Bestand, Bundle `index-lErwdf7K.js`). Stempel 2026-12-04 → 2026-12-05. Nicht mergen, die Hauptsitzung prüft.

## Neue Einträge (ergänzt)

PR 6049 sagte „Patch Notes: keine – intern“, bringt Besuchern aber 24 neue Termine (`releases.json` 951 → 975, alle mit Kennung `auto-a2y-…`, main und live gleich). Daraus zwei Einträge:

- `data/patchnotes/filmtermine-im-fernsehen-bis-weihnachten.yaml` (neu): „Zehn Filmtermine im Fernsehen bis Weihnachten“ / „Etwa Prinzessin Mononoke an Heiligabend auf ProSieben MAXX“, `highlight: true` (einziger Höhepunkt). Zehn ist der Zuwachs und zugleich der Bestand dieser Art: My Hero Academia: Two Heroes (11.12.), My Hero Academia: The Movie - Heroes Rising (18.12.), Tokyo Godfathers (ZDFneo, 13.12.), Prinzessin Mononoke (24.12.), Digimon Adventure tri. Chapter 1, 2, 4, 5, 6 und Beauty Water (25.12.). Am Quellartikel gegengelesen: Mononoke 24.12. 19:55 Uhr, die Digimon-Filme und Beauty Water mit denselben Uhrzeiten, „Sprache: Deutsch“. Die Uhrzeit steht nicht im Eintrag, weil der Fließtext desselben Artikels für Mononoke 22:25 Uhr nennt. Die zwei My-Hero-Academia-Filme und Tokyo Godfathers habe ich nicht selbst am Artikel gelesen (Stichprobe in PR 6049).
- `data/patchnotes/heidi-und-wickie-ab-15-12-bei-rtl-plus.yaml` (neu): „Zwei Klassiker ab 15.12. bei RTL+“ / „Heidi sowie Wickie und die starken Männer, alle Folgen“. Am Quellartikel gegengelesen: 15. Dezember 2026, 52 und 78 Episoden „(komplett)“, Sprache Deutsch, Stream RTL+ und Prime Video. Die Biene Maja aus demselben Artikel hat keinen Termin bekommen und steht darum nicht im Eintrag.

Beide Dateien tragen kein Feld `datum` und bekommen damit den Merge-Tag. Mit `datum: '2026-12-05'` wird `pipeline/check-patchnotes.ts` rot (siehe Befunde).

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/disc-termine-mit-zusatz-im-namen-zugeordnet.yaml`: „Neue Blu-ray-Termine für fünf Serien“ / „Etwa Sakamoto Days, Bocchi the Rock! und Infinite Stratos“ → „Blu-ray-Termine für Arte und Kill Blue“ / „Beide am 29.01.2027, im Detail-Panel unter „Im Handel““. Hier weiche ich bewusst vom alten Inhalt ab, weil die genannten Beispiele nicht stimmen: Die neuen Termine für Sakamoto Days und Bocchi the Rock! (beide 04.12.) sind überholt, ein späterer Artikel (27.11.) verschiebt sie auf 11.12. und 18.12., und diese Tage standen schon im Bestand. Infinite Stratos trägt jetzt zwei Tage (22.01. und 29.01.2027). Arte und Kill Blue habe ich am Artikel gelesen (Tabelle: 29.01., Blu-ray), beide hatten vorher keinen Disc-Termin. „Fünf“ war der Zuwachs eines PR; heute kamen neun Disc-Termine dazu, davon vier fraglich, deshalb keine Zahl.
- `data/patchnotes/filterfenster-ein-zurueck-fuer-alle-chips.yaml`: „Filterfenster: Ein Zurück schließt es, nicht jeden Chip“ / „Mehrere Chip-Klicks brauchen kein mehrfaches Zurück mehr“ → „Zurück schließt das Filterfenster in einem Schritt“ / „In der Datenbank, auch nach mehreren angeklickten Filtern“. „Chip“ ist ein Wort aus dem Code; der Ort fehlte (laut PR 5986 betraf es nur die Datenbank). Live: die Änderung in `router.ts` steht im Bundle des Stands e2a708021.
- `data/patchnotes/titipo-netflix-folgen-zaehlen-wie-der-katalog.yaml`: „Titipo: Netflix zeigt Folgen 1–26, nicht 1–13“ / „Keine erfundene Lücke „Nicht im Angebot 14–26“ mehr“ → „Titipo: Der kleine Zug: bei Netflix Folge 1–26“ / „Vorher 1–13 und der Hinweis „Nicht im Angebot: 14–26““. Der Titel heißt in `titles.json` „Titipo: Der kleine Zug“ (188066); „Netflix zeigt“ las sich, als hätte Netflix etwas geändert. Bestand: `dubRanges` 1–26 am Netflix-Weg, main und live gleich.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-04 → 2026-12-05.

Unverändert nach Prüfung: `aniverse-pillen-fuehren-zur-prime-seite` (Gantz 384 und Summer Wars 5681 tragen am Prime-Termin die Titelseite statt der Suche), `kalender-filter-bleiben-nach-neuladen` (Schlüssel `vorlieben.kalender.listen` steht im Live-Bundle), `kings-avatar-specials-keine-staffel`.

## Vorrat (2 → 2)

- bleibt: `tv-folgennummern-aus-adn` (seit 04.12.). Probe nicht erfüllt: `auto-15-tv-prosieben-maxx` in `public/data/releases.json` enthält „Götterbote“ nicht.
- bleibt: `deutsche-sprachausgabe-erkannt` (seit 03.12.). Probe nicht erfüllt: in `data/proposals/anime2you.json` tragen zwei Meldungen „deutsche Sprachausgabe/Vertonung“, eine davon weiter `unklar`.

## Merges des Tages ohne Eintrag (66 PRs gesichtet)

- 6069, 6021, 5986, 5967, 5969, 5966: bringen ihren Eintrag mit. 5973: Patch-Notes-Pflege selbst.
- 6049: ergänzt (zwei Einträge, siehe oben).
- 6050, 6057: zu Recht keine, weil nur Vorschlagsdateien unter `data/proposals/` (Schatten, nichts im Bau).
- 6001: zu Recht keine, weil der Bestandsbau wieder grün wird; The One Piece bleibt hinter dem Schalter, für Besucher ändert sich nichts.
- 6020: zu Recht keine, weil nur `public/data/pruefstand.json` (Zähler für den Betreiber).
- 6062, 6055, 6039, 6044: zu Recht keine, weil Messung und Protokoll im Hintergrunddienst und Kennzahlen.
- 6045, 6013, 6012: zu Recht keine, weil Browser-Ergänzung für den Betreiber.
- 5980, 5979, 5975: zu Recht keine, weil Bekannt-Liste und Zählregeln ohne geänderte Anzeige (laut PR-Text 0 geänderte Zuordnungen).
- übrige 44 (Doku, Berichte, Tests, Werkzeuge, CI, Kennzahlen): zu Recht keine. Nach Titel und Dateiliste gesichtet, nicht jeder Diff gelesen; keiner ändert `web/src/`, `shared/`, `data/` oder `public/data/`.

## Befunde

- **Überholte Disc-Termine live.** Die automatische Übernahme (PR 6049, 6069) hat Tage aus einem Verschiebungs-Artikel vom 17.11. übernommen, die ein Artikel vom 27.11. schon wieder verschoben hat: Sakamoto Days 04.12. (gilt 11.12.), Bocchi the Rock! 04.12. (gilt 18.12.). My Love Story with Yamada-kun at Lv999 trägt 06.11. aus einem Artikel vom 15.10. (verschoben auf 20.11.). Infinite Dendrogram trägt den 20.11. jetzt doppelt (Handeintrag und automatisch). Umgekehrt bei Die Königin der tausend Jahre: der neue Tag 28.01.2027 stammt aus dem Verschiebungs-Artikel, der Handeintrag nennt weiter den 10.12. Infinite Stratos: 22.01. und 29.01.2027 aus zwei Artikeln. Belege: `data/proposals/anime2you-extraktion.json` (Zitate mit altem und neuem Tag) und `public/data/releases.json`. Nicht behoben, das ist Datenarbeit außerhalb dieses Laufs.
- `pipeline/check-patchnotes.ts` wird rot, sobald eine Datei einen 31. festen Tag (`datum`) trägt: Die Zusicherung „alle Einträge des Ordners werden ausgeliefert“ zählt gegen `MAX_TAGE = 30`, im Ordner stehen 30 feste Tage. Ein neuer Eintrag kann deshalb seinen Wirkungstag nicht mehr tragen.
- Den Artikel 1072337 (Verschiebungen vom 17.11.) konnte ich nicht abrufen (403); seine Zitate kenne ich nur aus der Extraktionsdatei.
- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo, gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.

## Geprüft

Neun `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn.
