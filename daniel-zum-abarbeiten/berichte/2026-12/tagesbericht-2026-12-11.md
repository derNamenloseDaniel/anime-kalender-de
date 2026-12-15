# Tagesbericht Freitag, 11.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-11 und 2026-12-10, Tagesgrenze Europe/Berlin). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

73 PRs gemergt (Vortag 77): 6 von Hand, 32 vom Nacht-Merger, 35 von der App. Story-Punkte (nur Hand) 20 (Vortag 12).

## Wo es Probleme gab

- **Bestandsbau rot 12,91 h** (Vortag 1,53 h): `bestand-bauen.yml` 20 von 35 Läufen rot, Fehlschritt „Änderungen committen“ 15 mal.
- **Stau:** 21 offene PRs (Vortag 10), ältester 24,7 h, 2 über 24 h.
- **Wartezeit:** Median offen bis Merge (Hand) 6,39 h (Vortag 3,58 h); grüne Kette bis Merge 0,38 h (Vortag 0,12 h).
- **Prüfer:** Freigabe in Runde 1 71,1 % (Vortag 82,0 %), Nachbesserungen 0,37 je PR (Vortag 0,18).
- **Rote Läufe 58 (Vortag 59):** `nacht-merger.yml` 14 von 362, `pr-pruefung.yml` 9 von 150, `mutationsprobe.yml` 5, `nachlauf.yml` 4, `delta-wache.yml` 3 von 4, `zug-fahrt.yml` 2, `cloud-abgabe.yml` 1.
- **Kette langsamer:** Median 11,79 min (Vortag 7,68 min).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 10.12. | 11.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 77 (2 / 48 / 27) | 73 (6 / 32 / 35) |
| Story-Punkte (nur Hand) | 12 | 20 |
| Prüfer: Freigabe in Runde 1 | 82,0 % (50 PRs) | 71,1 % (38 PRs) |
| Nachbesserungen je PR | 0,18 | 0,37 |
| Median offen bis Merge (Hand) | 3,58 h | 6,39 h |
| Median grüne Kette bis Merge (Hand) | 0,12 h | 0,38 h |
| Lehren | 0 | 0 |
| Rote Läufe | 59 | 58 |
| Bestandsbau rot | 1,53 h | 12,91 h |
| Reverts / Sammler-Rückstand | 0 / 0 | 0 / 0 |
| Median Bau / Kette | 22,94 / 7,68 min | 20 / 11,79 min |
| titles.json (gzip) | 853,3 KB | 854,1 KB |
| Wochen-Kacheln (gzip) | 10,5 KB | 10,8 KB |
| Offene PRs (Stau) | 10 (ältester 13,5 h) | 21 (ältester 24,7 h, 2 über 24 h) |

**Auffällig:** Schwächster Tag der Woche bei Bestandsbau (12,91 h rot) und Stau (21 offene PRs).

## Schreiblast

Für diesen Tag nicht gemessen.
