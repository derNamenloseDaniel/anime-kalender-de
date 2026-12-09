# Tagesbericht Sonntag, 06.12.2026

Geschrieben am 09.12. (Cloud-Lauf). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-06 und 2026-12-05, Tagesgrenze Europe/Berlin; Zeile 06.12. mit `node tools/tageskennzahlen.mjs --anhaengen --von=2026-12-06 --bis=2026-12-06`, 219 Abrufe), Inhalte aus den gemergten PRs (REST `pulls?state=closed`, 05.12. 23:00Z bis 06.12. 23:00Z, 111 Treffer) und `git log origin/main`. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

**Lehren offen:** `daniel-zum-abarbeiten/berichte/lehren.md` endet im Repo mit Einträgen vom 02.12. (18 Zeilen); die Einträge ab 03.12. liegen nur in der lokalen Fassung der Hauptsitzung. Das Feld `lehren` fehlt deshalb in der Zeile 06.12. (das Skript hätte 0 geschrieben, das wäre nicht belegt).

## Was geschafft wurde

111 PRs gemergt (Vortag 106): 7 von Hand, 58 vom Nacht-Merger, 46 von der App (Zählung der Kennzahl). Gegenprobe über die PR-Liste: 65 PRs auf `zug` (64 Personenkonto, 1 `claude[bot]`), davon 58 mit Label `nacht-merger`; 36 Daten-App-PRs und 10 Fahrten (`chore(zug): Fahrt`, `github-actions`) auf `main`. Zusammen 111. Erster Tag, an dem der Nacht-Merger die meisten Code-PRs mergt (58 von 65).

**Für Besucher**

- **Anzeige:** Gekürzte Kartentitel zeigen den ganzen Namen beim Darüberfahren (6138, eigener Tooltip 6161); Fahne „Neu bei …“ bleibt auf der schmalen Karte einzeilig (6152); Reiter eines noch nicht erschienenen Teils gestrichelt (6155); Kalenderknopf auch an Disc-Ausgaben nur aus aniSearch (6157).
- **Daten:** JoJo Steel Ball Run 4th–6th Stage mit Netflix-Start 25.06.2027 als Ankündigung und eigener Handlung (6159, 6163, 6180); belegter Disc-Termin bleibt trotz aniSearch-Disc-Index (6127); JustWatch-Abo-Weg trägt das Hand-Ja (6112); Claude-Lesungen mit zweiter Namensstufe (6075); Netflix-Tudum-Artikel als Beleg (6167); Wiedervorlagen schließen durch ihre Meldung (6158).
- **Erweiterung:** Prime-Karten bleiben nach Übernahme erledigt (6156); Frame-Ausfall mit Grund statt „?“ (6173).
- **News:** Patch Notes 05.12. (6141).

**Betrieb**

- **Zug und Nacht-Merger:** Probe-Zweig mit App-Token löschen (6073), Warnung bei gescheitertem `ls-remote` (6085); Nacht-Merger leitet `merge=union`-Listen ab statt zu überspringen (6098).
- **Tests und Mutationsprobe:** Tests für ungetestete `pipeline/lib`-Helfer (6090, 6092), Mutationsläufer-Anker (6074, 6089, 6091, 6105), `diff-mutanten` (6079), Befund-Schritte der Mutationsprobe (6133).
- **Wächter:** Blocker für Quellen ohne Erfolg seit 7 Tagen (6077), Alterswache für Hand-Mängel (6080), DD-10 und DD-12 als Bestandswarnungen (6093, 6095), Invarianten-Bestandslauf (6094), Pfad-Wächter prüft Links (6182), Lighthouse misst LCP und Bytes je Lauf (6087), D1-Migrationen über CI (6172).
- **Ablage und Doku:** Berichte in Monatsordner (6174, 6175, 6185), `prtext/` entfernt und gesperrt (6183, 6184), tote Pfade (6097, 6181), Prüftisch Tooling & Läufe (6130), Tageskennzahlen 05.12. (6131) und Läufe je Workflow in `tage.jsonl` (6134), Live-Nachprüfungen (6146, 6151).

## Wo es Probleme gab

- **Bestandsbau 6,99 h rot (Vortag 0,45 h):** 8 von 36 Läufen von `bestand-bauen.yml` rot (`laeufeJeWorkflow`). Die Ursache ist nicht belegt; die Fehlschritte des Tages hat die Zeile nicht (`fehlschritte` fehlt).
- **5 Reverts, 5 Sammler-Rückstände (Vortag 1 und 1):** Belegt sind fünf Commits „chore(data): Sammler-Stand zurückgenommen“ auf `origin/main` am 06.12. zwischen 05:29Z und 11:28Z (f8ff6dc0b, 2dfb970f6, 5136a48df, 293d05ccd, 905cb7651), mit wachsender Liste (2 bis 16 Commits). Sie fallen in die Zeit des roten Bestandsbaus; ein Zusammenhang ist nicht belegt.
- **Rote Läufe 31 (Vortag 30):** Am häufigsten `pr-pruefung.yml` (11 von 151), `bestand-bauen.yml` (8), `mutationsprobe.yml` (5), `nacht-merger.yml` (4).
- **Story-Punkte 29 (Vortag 182):** Die Kennzahl zählt nur Hand-Merges (7); dass sie fällt, folgt aus dem Wechsel zum Nacht-Merger, nicht aus weniger Arbeit (111 Merges).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 05.12. | 06.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 106 (62 / 4 / 40) | 111 (7 / 58 / 46) |
| Story-Punkte | 182 | 29 |
| Prüfer: Freigabe in Runde 1 | 71,2 % (66 PRs) | 78,5 % (65 PRs) |
| Nachbesserungen je PR | 0,38 | 0,25 |
| Median offen bis Merge (Hand) | 0,83 h | 0,67 h |
| Median grüne Kette bis Merge (Hand) | 0,33 h | 0,37 h |
| Lehren | 8 | offen (s. o.) |
| Rote Läufe | 30 | 31 |
| Bestandsbau rot | 0,45 h | 6,99 h |
| Reverts / Sammler-Rückstand | 1 / 1 | 5 / 5 |
| Median Bau / Kette | 23,8 / 6,57 min | 21,86 / 7,88 min |
| titles.json (gzip) | 849,5 KB | 850,1 KB |
| Wochen-Kacheln (gzip) | 12,6 KB | 13,3 KB |
| Offene PRs (Stau) | 6 (ältester 0,2 h) | 4 (ältester 1,7 h, keiner über 24 h) |

**Auffällig:** Der Nacht-Merger übernimmt die Merges (58 gegen 4). Freigabe in Runde 1 stieg um 7,3 Punkte, Nachbesserungen sanken. Dagegen stiegen Bestandsbau rot (0,45 → 6,99 h) und Reverts (1 → 5) stark.

## Schreiblast

Nicht gemessen: Das Skript erhebt die Schreiblast nur für gestern und heute (Lauf am 09.12.); für den 06.12. fehlt das Feld.
