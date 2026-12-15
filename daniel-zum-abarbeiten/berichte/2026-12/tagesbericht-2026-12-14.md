# Tagesbericht Montag, 14.12.2026

Geschrieben am 15.12. (Cloud-Lauf, Nachholung). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-14 und 2026-12-13, Tagesgrenze Europe/Berlin). Inhalte der gemergten PRs wurden bei der Nachholung nicht ausgewertet. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

## Was geschafft wurde

87 PRs gemergt (Vortag 115): 8 von Hand, 31 vom Nacht-Merger, 48 von der App. Story-Punkte (nur Hand) 24 (Vortag 30).

## Wo es Probleme gab

- **Prüfer:** Freigabe in Runde 1 69,2 % (Vortag 82,1 %), Nachbesserungen 0,38 je PR (Vortag 0,21).
- **Rote Läufe 16 (Vortag 36):** `mutationsprobe.yml` 6 von 70 (Befund „Mutant überlebt“ 4, „Grundlauf rot“ 2), `nachlauf.yml` 5 von 82 (`check:lighthouse` 3, `check:tests-2` 2), `pr-pruefung.yml` 3 von 95, `bestand-bauen.yml` 1, `ladezeiten.yml` 1 von 1.
- **Bestandsbau rot 1,13 h** (Vortag 4,61 h).
- **Wochen-Kacheln (gzip):** 9,2 KB (Vortag 12,5 KB), also deutlich kleiner; Ursache nicht untersucht.

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 13.12. | 14.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 115 (8 / 70 / 37) | 87 (8 / 31 / 48) |
| Story-Punkte (nur Hand) | 30 | 24 |
| Prüfer: Freigabe in Runde 1 | 82,1 % (78 PRs) | 69,2 % (39 PRs) |
| Nachbesserungen je PR | 0,21 | 0,38 |
| Median offen bis Merge (Hand) | 1,00 h | 0,59 h |
| Median grüne Kette bis Merge (Hand) | 0,28 h | 0,19 h |
| Lehren | 0 | 0 |
| Rote Läufe | 36 | 16 |
| Bestandsbau rot | 4,61 h | 1,13 h |
| Reverts / Sammler-Rückstand | 3 / 3 | 0 / 0 |
| Median Bau / Kette | 17,88 / 8,92 min | 23,05 / 8,35 min |
| titles.json (gzip) | 855,3 KB | 856,8 KB |
| Wochen-Kacheln (gzip) | 12,5 KB | 9,2 KB |
| Offene PRs (Stau) | 4 (ältester 72,2 h, 1 über 24 h) | 0 |

**Auffällig:** Stau leer, keine Reverts, niedrigste Wartezeit der Reihe (0,59 h offen bis Merge). Dafür Runde-1-Quote wieder unter 70 %.

## Schreiblast (Wache gegen Tagesbudget)

Tag 14.12. Budget aus `tools/tageskennzahlen-schreiblast.mjs` (Läufe 500, PRs 20, Kommentare 80, Commits 30; WARNUNG ab Budget, ALARM über dem Doppelten).

| Identität | Läufe | PRs | Kommentare | Commits | Dispatches |
|---|---|---|---|---|---|
| Personenkonto | 455 | 36 | 67 | 52 | 99 |
| Daten-App | 924 | 42 | 1 | 42 | 284 |
| github-actions[bot] | 191 | 7 | 170 | 33 | 185 |
| claude[bot] | 3 | 0 | 1 | 1 | 0 |
| **Summe** | 1047 (Gesamtzahl) | 85 | 239 | 128 | 568 |
| **Budget** | 500 | 20 | 80 | 30 | – |
| 08.12. (Summe, letzter gemessener Tag) | 850 | 43 | 156 | 81 | 578 |

Läufe 1047/500 über dem Doppelten (ALARM), PRs 85/20, Kommentare 239/80, Commits 128/30 ebenfalls ALARM. Gegenüber dem 08.12. höher: Läufe +23 %, PRs +98 %, Kommentare +53 %, Commits +58 %, Dispatches −2 % (eigene Rechnung). Für 09.–13.12. gibt es keine Schreiblast.
