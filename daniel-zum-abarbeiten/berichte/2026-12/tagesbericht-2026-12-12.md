# Tagesbericht Samstag, 12.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-12 und 2026-12-11, Tagesgrenze Europe/Berlin). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

112 PRs gemergt (Vortag 73): 6 von Hand, 74 vom Nacht-Merger, 32 von der App. Story-Punkte (nur Hand) 24 (Vortag 20). Höchster Durchsatz der Zeilen seit 08.12.

## Wo es Probleme gab

- **Rote Läufe 135 (Vortag 58):** `pr-pruefung.yml` 73 von 248 (Fehlschritte „Alle Teiljobs grün?“ 15, `check:tests-2` 11, `check:tests-1` 4), `mutationsprobe.yml` 16 von 324, `nacht-merger.yml` 16 von 54 (Flakes 9), `nachlauf.yml` 13 von 50, `bestand-bauen.yml` 12 von 31, dazu `delta-wache.yml` 2 von 2 und je 1 bei `cloud-abgabe.yml`, `claude-anime2you-extraktion.yml`, `claude-wache-urteil.yml`.
- **Revert 1, Sammler-Rückstand 1** (Vortag 0 / 0).
- **Prüfer:** Freigabe in Runde 1 nur 60,0 % bei 80 PRs (Vortag 71,1 %), Nachbesserungen 0,47 je PR.
- **Wartezeit:** Median offen bis Merge (Hand) 7,61 h, grüne Kette bis Merge 0,59 h (beide höchster Wert der Zeilen 08.–14.12.).
- **Bestandsbau rot 12,07 h** (Vortag 12,91 h). Kette: Median 15,55 min (Vortag 11,79 min).
- **Stau:** 1 offener PR, 48,2 h alt.

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 11.12. | 12.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 73 (6 / 32 / 35) | 112 (6 / 74 / 32) |
| Story-Punkte (nur Hand) | 20 | 24 |
| Prüfer: Freigabe in Runde 1 | 71,1 % (38 PRs) | 60,0 % (80 PRs) |
| Nachbesserungen je PR | 0,37 | 0,47 |
| Median offen bis Merge (Hand) | 6,39 h | 7,61 h |
| Median grüne Kette bis Merge (Hand) | 0,38 h | 0,59 h |
| Lehren | 0 | 0 |
| Rote Läufe | 58 | 135 |
| Bestandsbau rot | 12,91 h | 12,07 h |
| Reverts / Sammler-Rückstand | 0 / 0 | 1 / 1 |
| Median Bau / Kette | 20 / 11,79 min | 21,65 / 15,55 min |
| titles.json (gzip) | 854,1 KB | 854,8 KB |
| Wochen-Kacheln (gzip) | 10,8 KB | 11,6 KB |
| Offene PRs (Stau) | 21 (ältester 24,7 h, 2 über 24 h) | 1 (ältester 48,2 h) |

**Auffällig:** Viel Durchsatz bei niedrigster Qualität der Woche: meiste roten Läufe (135), niedrigste Runde-1-Quote (60,0 %), erster Revert seit dem 08.12.

## Schreiblast

Für diesen Tag nicht gemessen.
