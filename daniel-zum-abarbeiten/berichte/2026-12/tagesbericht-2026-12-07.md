# Tagesbericht Montag, 07.12.2026

Geschrieben am 09.12. (Cloud-Lauf). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-07 und 2026-12-06, Tagesgrenze Europe/Berlin; Zeile 07.12. mit `node tools/tageskennzahlen.mjs --anhaengen --von=2026-12-07 --bis=2026-12-07`), Inhalte aus den gemergten PRs (REST `pulls?state=closed`, 06.12. 23:00Z bis 07.12. 23:00Z, 78 Treffer) und `git log origin/main`. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

**Lehren offen:** wie am 06.12. — `lehren.md` im Repo endet am 02.12.; das Feld `lehren` fehlt in der Zeile.

## Was geschafft wurde

78 PRs gemergt (Vortag 111): 9 von Hand, 31 vom Nacht-Merger, 38 von der App (Zählung der Kennzahl). Gegenprobe über die PR-Liste: 41 PRs auf `zug` (38 Personenkonto, 2 `claude[bot]`, 1 Daten-App), davon 32 mit Label `nacht-merger`; 29 Daten-App-PRs und 8 Fahrten auf `main`. Zusammen 78. Die Kennzahl zählt den einen Daten-App-PR auf `zug` mit Label als App, nicht als Nacht-Merger (daher 31 statt 32).

**Für Besucher**

- **Neuer Reiter „Verpasst?“:** ungesehene Favoriten in vier Bereichen (6256), mit eigener Seite `/verpasst/` für die Link-Vorschau (6276).
- **Daten:** JoJo Steel Ball Run 4th–6th Stage als eigener Titel mit Teaser (6186); AniList-Kennungen angekündigter Titel vorab holen (6194); CR-Wache führt keine schon beobachtete Folge als laufende Zahl (6267).
- **Erweiterung:** Prime-Liste lässt gemeldete Titel weg, Bereich „Erneut melden“ mit Grund (6224).

**Betrieb**

- **Test-Ratsche:** 20 PRs mit direkten Tests für ungetestete Funktionen in `pipeline/lib` (R5 bis R28, z. B. 6196, 6200, 6205, 6208, 6213, 6223).
- **Zug und Nacht-Merger:** Abrufverbrauch je Lauf gesenkt (6197); Union-Nachzug bei DIRTY (6255); auf `zug` nur ein Nachzug je Lauf (6273); Tor am PR nach `zug` nur mit Zug-Spitze und grüner Kette (6264); schneller Weg ohne Kette bei geprüftem Zug-Stand und reinen Daten (6265); Cloud-Stillstand-Tor (6278).
- **Doku und Ablage:** Berichtspfade auf Monatsordner (6252, 6253, 6260), Pfad-Wächter-Grenze 2 → 0 (6251), `pr-einreichen` setzt den Titel nie still aus dem Zweignamen (6195), Bestandsbau rot 07.12. im Status eingetragen (6244).

## Wo es Probleme gab

- **Bestandsbau 2,91 h rot (Vortag 6,99 h):** 5 von 36 Läufen rot; Fehlschritt laut `laeufeJeWorkflow`: „bauen / Änderungen committen“ (2 Läufe). Die übrigen drei Fehlschritte und die Ursache sind nicht belegt.
- **1 Revert, 1 Sammler-Rückstand:** Commit e346213e7 „chore(data): Sammler-Stand zurückgenommen“ (8 Commits), 07.12. 06:59Z.
- **Stau 14 offene PRs, ältester 23,5 h (Vortag 4, 1,7 h):** Höchster Stand der vier Tage; keiner über 24 h. Der Median offen bis Merge (Hand) stieg auf 1,48 h. Die Ursache ist nicht belegt; der Bericht `durchsatz-zug-2026-12-08.md` zerlegt die Wartezeit der `zug`-PRs ab 07.12. 12:00Z.
- **Rote Läufe 26:** `pr-pruefung.yml` 7 von 145 (Fehlschritt „Alle Teiljobs grün?“ 7, Logik 1 und 2 je 2), `mutationsprobe.yml` 6, `bestand-bauen.yml` 5, `nachlauf.yml` 4, `nacht-merger.yml` 3.

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 06.12. | 07.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 111 (7 / 58 / 46) | 78 (9 / 31 / 38) |
| Story-Punkte (nur Hand) | 29 | 41 |
| Prüfer: Freigabe in Runde 1 | 78,5 % (65 PRs) | 82,5 % (40 PRs) |
| Nachbesserungen je PR | 0,25 | 0,20 |
| Median offen bis Merge (Hand) | 0,67 h | 1,48 h |
| Median grüne Kette bis Merge (Hand) | 0,37 h | 0,35 h |
| Lehren | offen | offen |
| Rote Läufe | 31 | 26 |
| Bestandsbau rot | 6,99 h | 2,91 h |
| Reverts / Sammler-Rückstand | 5 / 5 | 1 / 1 |
| Median Bau / Kette | 21,86 / 7,88 min | 21,68 / 9,1 min |
| titles.json (gzip) | 850,1 KB | 850,4 KB |
| Wochen-Kacheln (gzip) | 13,3 KB | 9,9 KB |
| Offene PRs (Stau) | 4 (ältester 1,7 h) | 14 (ältester 23,5 h, keiner über 24 h) |

**Auffällig:** Freigabe in Runde 1 erreicht 82,5 % (Ziel 80 %). Weniger Merges (78), mehr Stau (14). Wochen-Kacheln sanken um 3,4 KB (Wochenwechsel am Montag; Ursache nicht geprüft).

## Schreiblast

Nicht gemessen: Das Skript erhebt die Schreiblast nur für gestern und heute (Lauf am 09.12.); für den 07.12. fehlt das Feld.
