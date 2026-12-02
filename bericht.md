# Bericht mighty-nein-reiter-0212
- Code-Zweig `fix/mighty-nein-reiter-0212` (Basis `origin/zug`, ein Commit e4ebe6323) gepusht; **PR noch nicht eröffnet** (Text liegt in `pr.md` auf `prtext/mighty-nein-reiter-0212`; Einreichen: `bash tools/pr-einreichen.sh` mit diesem Text).
- Lesekette: Reiter nur aus `s` der Detaildatei; Cartoons haben keine aniSearch-Folgenliste → `schreibeFolgenDateien` überspringt sie → keine Datei, kein Indexeintrag, kein Reiter.
- Klasse: genau 1 angekündigter Fall (Mighty Nein, `-219080`); 2 ältere erschienene `cr-`-Releases (Start 13/25 hinter Staffel 1) nicht Teil der Klasse, nicht geprüft.
- Bau: `staffelnAusReleases` (Staffel 1 aus `staffeln[0]`, weitere aus `firstEpisodeNumber`/`episodeCount`, lückenlos oder gar nichts) → `{ f: [], de, s }`, keine `zaehlung`-Zeile. Schnellweg am echten Bestand: `[[1,1,8],[2,9,16]]`, `de` ergibt 1–8.
- Wächter: neuer Zähler „ohne Reiter“ im Bestandsprüfer, `BEKANNT` leer. Vorher am Bestand Exit 1, Unit- und Verdrahtungstests grün, Mutant (Aufruf entfernt) rot.
- **Nicht erzeugt:** `public/data/folgen/-219080.json`/`index.json` (kein `data/cache` in der Cloud, nie von Hand). Der Bestandsprüfer wird bis zum Bestandsbau nach Merge rot bleiben, erwartet. Nach Deploy messen: `folgen/-219080.json` 200 und Reiter 1/2 im Panel; Live-Messung noch offen.
- Offen/Risiko: Folge-Zeilen von Staffel 2 stehen ohne Titel da (nur Nummern, wie Horizonte). Browser-Sichtprüfung des Reiters im Panel nicht gefahren.
- Eine Sache zum Prüfen für den Dirigenten: der erste Commit enthält auch die Wächter-Änderung (ein abgelehnter Commit hatte sie schon gestaged); beides gehört zur selben Verhaltensänderung, kein Umbau.
Rückblick: gut — Schnellweg und Klassenzählung vor dem Bau. Schlecht — Heredocs/Listensortierung kosteten Anläufe. Unerwartet — `check-logic-liste.txt` verlangt `-` vor `.`. Vorschlag — Neues Test-Listen-Format im Bauer-Merkblatt nennen. Veraltet — `BEKANNT`-Grund „Auftrag offen, 24.11.2026“ (entfernt).
