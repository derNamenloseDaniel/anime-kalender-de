# Tagesbericht Donnerstag, 10.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-10 und 2026-12-09, Tagesgrenze Europe/Berlin). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

77 PRs gemergt (Vortag 67): 2 von Hand, 48 vom Nacht-Merger, 27 von der App. Story-Punkte (nur Hand) 12 (Vortag 16).

## Wo es Probleme gab

- **Rote Läufe 59 (Vortag 35):** `nacht-merger.yml` 33 von 545 (Fehlschritt „Freigegebene PRs mergen“ 15, Flakes 18), `pr-pruefung.yml` 12 von 183, `mutationsprobe.yml` 5 von 158, dazu je 1–2 bei `nachlauf.yml`, `bestand-bauen.yml`, `claude-anime2you-extraktion.yml`, `refresh-hourly.yml`, `zug-fahrt.yml`, `wecker-wache.yml`, `pr-pruefer-nachtrag.yml`.
- **Bestandsbau rot 1,53 h** (Vortag 0 h).
- **Stau:** 10 offene PRs, ältester 13,5 h, keiner über 24 h (Vortag 3).
- **Wartezeit:** Median offen bis Merge (Hand) 3,58 h (Vortag 2,94 h).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 09.12. | 10.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 67 (3 / 33 / 31) | 77 (2 / 48 / 27) |
| Story-Punkte (nur Hand) | 16 | 12 |
| Prüfer: Freigabe in Runde 1 | 80,6 % (36 PRs) | 82,0 % (50 PRs) |
| Nachbesserungen je PR | 0,28 | 0,18 |
| Median offen bis Merge (Hand) | 2,94 h | 3,58 h |
| Median grüne Kette bis Merge (Hand) | 0,23 h | 0,12 h |
| Lehren | 0 | 0 |
| Rote Läufe | 35 | 59 |
| Bestandsbau rot | 0 h | 1,53 h |
| Reverts / Sammler-Rückstand | 0 / 0 | 0 / 0 |
| Median Bau / Kette | 25 / 8,84 min | 22,94 / 7,68 min |
| titles.json (gzip) | 852,2 KB | 853,3 KB |
| Wochen-Kacheln (gzip) | 10,3 KB | 10,5 KB |
| Offene PRs (Stau) | 3 (ältester 0,2 h) | 10 (ältester 13,5 h) |

**Auffällig:** Mehr Merges, aber auch mehr rote Läufe; Hauptanteil Nacht-Merger (33).

## Schreiblast

Für diesen Tag nicht gemessen.
