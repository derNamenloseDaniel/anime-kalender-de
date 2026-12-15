# Tagesbericht Mittwoch, 09.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-09 und 2026-12-08, Tagesgrenze Europe/Berlin; Zeile mit `node tools/tageskennzahlen.mjs --anhaengen --von=2026-12-09 --bis=2026-12-14`). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

67 PRs gemergt (Vortag 51): 3 von Hand, 33 vom Nacht-Merger, 31 von der App. Story-Punkte (nur Hand) 16 (Vortag 28).

## Wo es Probleme gab

- **Rote Läufe 35 (Vortag 9):** `mutationsprobe.yml` 20 von 141 (Fehlschritt „Mutant überlebt oder Liste unbrauchbar“ 15), `pr-pruefung.yml` 5 von 163, `nachlauf.yml` 5 von 74, `nacht-merger.yml` 3 von 476, je 1 bei `deploy.yml` und `refresh-hourly.yml`.
- **Prüfer:** Freigabe in Runde 1 nur 80,6 % (Vortag 92,0 %), Nachbesserungen 0,28 je PR (Vortag 0,08).
- **Wartezeit:** Median offen bis Merge (Hand) 2,94 h (Vortag 2,53 h).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 08.12. | 09.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 51 (9 / 16 / 26) | 67 (3 / 33 / 31) |
| Story-Punkte (nur Hand) | 28 | 16 |
| Prüfer: Freigabe in Runde 1 | 92,0 % (25 PRs) | 80,6 % (36 PRs) |
| Nachbesserungen je PR | 0,08 | 0,28 |
| Median offen bis Merge (Hand) | 2,53 h | 2,94 h |
| Median grüne Kette bis Merge (Hand) | 0,27 h | 0,23 h |
| Lehren | offen | 0 |
| Rote Läufe | 9 | 35 |
| Bestandsbau rot | 0 h | 0 h |
| Reverts / Sammler-Rückstand | 0 / 0 | 0 / 0 |
| Median Bau / Kette | 19,63 / 7,57 min | 25 / 8,84 min |
| titles.json (gzip) | 851,3 KB | 852,2 KB |
| Wochen-Kacheln (gzip) | 9,9 KB | 10,3 KB |
| Offene PRs (Stau) | 4 (ältester 41,4 h, 1 über 24 h) | 3 (ältester 0,2 h) |

**Auffällig:** Der Stau vom Vortag ist weg (kein PR über 24 h). Dafür viermal so viele rote Läufe, fast alle aus der Mutationsprobe.

## Schreiblast

Für diesen Tag nicht gemessen (die Zeile enthält kein Feld `schreiblast`; das Skript misst nur gestern und heute).
