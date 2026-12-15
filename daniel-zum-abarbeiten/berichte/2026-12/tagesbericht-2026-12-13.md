# Tagesbericht Sonntag, 13.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-13 und 2026-12-12, Tagesgrenze Europe/Berlin). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

115 PRs gemergt (Vortag 112): 8 von Hand, 70 vom Nacht-Merger, 37 von der App. Story-Punkte (nur Hand) 30 (Vortag 24), höchster Wert der Zeilen 08.–14.12.

## Wo es Probleme gab

- **Reverts 3, Sammler-Rückstand 3** (Vortag 1 / 1).
- **Stau:** 4 offene PRs, ältester 72,2 h, 1 über 24 h (Vortag: 1 offener, 48,2 h).
- **Rote Läufe 36 (Vortag 135):** `pr-pruefung.yml` 13 von 191 (Fehlschritte „Alle Teiljobs grün?“ 13, `check:tests-1` 6, `check:tests-2` 5), `mutationsprobe.yml` 7 von 222, `nacht-merger.yml` 7 von 71, `bestand-bauen.yml` 4, `delta-wache.yml` 2 von 2, je 1 bei `nachlauf.yml`, `claude-anime2you-extraktion.yml`, `zug-fahrt.yml`.
- **Bestandsbau rot 4,61 h** (Vortag 12,07 h).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 12.12. | 13.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 112 (6 / 74 / 32) | 115 (8 / 70 / 37) |
| Story-Punkte (nur Hand) | 24 | 30 |
| Prüfer: Freigabe in Runde 1 | 60,0 % (80 PRs) | 82,1 % (78 PRs) |
| Nachbesserungen je PR | 0,47 | 0,21 |
| Median offen bis Merge (Hand) | 7,61 h | 1,00 h |
| Median grüne Kette bis Merge (Hand) | 0,59 h | 0,28 h |
| Lehren | 0 | 0 |
| Rote Läufe | 135 | 36 |
| Bestandsbau rot | 12,07 h | 4,61 h |
| Reverts / Sammler-Rückstand | 1 / 1 | 3 / 3 |
| Median Bau / Kette | 21,65 / 15,55 min | 17,88 / 8,92 min |
| titles.json (gzip) | 854,8 KB | 855,3 KB |
| Wochen-Kacheln (gzip) | 11,6 KB | 12,5 KB |
| Offene PRs (Stau) | 1 (ältester 48,2 h) | 4 (ältester 72,2 h, 1 über 24 h) |

**Auffällig:** Höchster Durchsatz der Reihe (115 Merges) bei deutlich besserer Qualität als am Vortag (Runde 1: 82,1 %, rote Läufe 36), aber 3 Reverts und ein 72,2 h alter offener PR.

## Schreiblast

Für diesen Tag nicht gemessen.
