# Tagesbericht Dienstag, 08.12.2026

Geschrieben am 09.12. (Cloud-Lauf). Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-08 und 2026-12-07, Tagesgrenze Europe/Berlin; Zeile 08.12. mit `node tools/tageskennzahlen.mjs --anhaengen --von=2026-12-08 --bis=2026-12-08`), Inhalte aus den gemergten PRs (REST `pulls?state=closed`, 07.12. 23:00Z bis 08.12. 23:00Z, 51 Treffer) und `git log origin/main`. Ansicht: [kennzahlen.html](file:///C:/code/ai/anime-kalender-de/tools/kennzahlen/kennzahlen.html).

**Lehren offen:** wie am 06.12. — `lehren.md` im Repo endet am 02.12.; das Feld `lehren` fehlt in der Zeile.

## Was geschafft wurde

51 PRs gemergt (Vortag 78): 9 von Hand, 16 vom Nacht-Merger, 26 von der App (Zählung der Kennzahl). Gegenprobe über die PR-Liste: 25 PRs auf `zug` (alle Personenkonto), davon 16 mit Label `nacht-merger`; 24 Daten-App-PRs und 2 Fahrten auf `main`. Zusammen 51. Am 08.12. galt ein Zug-Halt (PR 6309, 6330); zwischen den Fahrten 6291 (00:10Z) und 6293 (21:58Z) kam knapp 22 h lang nichts nach `main` (Messung im Bericht `ziele-messung-2026-12-09.md`).

**Für Besucher**

- **Reiter „Verpasst?“:** goldener Rand für frisch Verpasstes (6279).
- **Daten:** gleiche Lesung mit neuem Datum bleibt stabil (6281); OVA-Blockname-Regex ohne Prototyp-Treffer (6282); ADN: verworfener Abzug behält den Katalogeintrag (6288), absolute Schwundgrenze, mehr als 5 Serien je Lauf streicht nichts (6313); geteilte Prime-Adressen nach gerichteter Adresse (6317); zwei Titel ohne AniList-Eintrag als belegte Ausnahme (6283).

**Betrieb**

- **Zug-Halt und Kette:** Ratschen messen bei PRs nach `zug` auch gegen `main` (6314); Nacht-Merger startet per `workflow_run`, Konflikt-Alarm bei DIRTY auf `zug` (6320); Selbstfreigaben für Zug-Halt und verwaiste Läufe (6330); Durchsatz-Messung `zug` (6315).
- **Tests stabiler:** Wächter lesen eingefrorene Auszüge statt Sammler-Dateien (6286, 6310), ADN-Ausreißer aus Fixture (6280), Hover-Cover-Messung zieht Läuferlast ab (6284, 6324), `fetchJson` mit echter Versuchszahl und gekapptem Retry-After (6287, 6316), Mutationsläufer spielt Rest nach SIGKILL zurück (6202).
- **Test-Ratsche:** weitere direkte Tests in `pipeline/lib` (6216, 6219, 6220, 6309).
- **Doku:** Mängel kein-weg Lauf 6, 16 Titel ohne Beleg (6322); Kommentar `geteilteAdressen` (6285).

## Wo es Probleme gab

- **Stau: ein PR über 24 h, ältester 41,4 h (Vortag keiner, 23,5 h):** Der Median offen bis Merge (Hand) stieg auf 2,53 h (Vortag 1,48 h). Welcher PR, ist in der Zeile nicht vermerkt; ein Zusammenhang mit dem Zug-Halt ist naheliegend, aber nicht belegt.
- **Rote Läufe 9 (Vortag 26):** `pr-pruefung.yml` 6 von 69 (Fehlschritte „Alle Teiljobs grün?“ 5, Logik 1 3, Workflows/`check:tests-1` 3), `nachlauf.yml` 2 (`check:lighthouse`), `zug-fahrt.yml` 1 („Fahrt“).
- **Weniger Durchsatz:** 51 Merges (Vortag 78), Fahrten 2 (Vortag 8). Ein Zusammenhang mit dem Zug-Halt ist naheliegend, aber nicht gemessen.

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 07.12. | 08.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 78 (9 / 31 / 38) | 51 (9 / 16 / 26) |
| Story-Punkte (nur Hand) | 41 | 28 |
| Prüfer: Freigabe in Runde 1 | 82,5 % (40 PRs) | 92,0 % (25 PRs) |
| Nachbesserungen je PR | 0,20 | 0,08 |
| Median offen bis Merge (Hand) | 1,48 h | 2,53 h |
| Median grüne Kette bis Merge (Hand) | 0,35 h | 0,27 h |
| Lehren | offen | offen |
| Rote Läufe | 26 | 9 |
| Bestandsbau rot | 2,91 h | 0 h |
| Reverts / Sammler-Rückstand | 1 / 1 | 0 / 0 |
| Median Bau / Kette | 21,68 / 9,1 min | 19,63 / 7,57 min |
| titles.json (gzip) | 850,4 KB | 851,3 KB |
| Wochen-Kacheln (gzip) | 9,9 KB | 9,9 KB |
| Offene PRs (Stau) | 14 (ältester 23,5 h) | 4 (ältester 41,4 h, 1 über 24 h) |

**Auffällig:** Bester Qualitätstag der vier: Freigabe in Runde 1 92,0 %, Nachbesserungen 0,08, kein roter Bestandsbau, keine Reverts, nur 9 rote Läufe. Dagegen der niedrigste Durchsatz (51 Merges) und der erste PR über 24 h offen.

## Schreiblast (Wache gegen Tagesbudget)

Je Identität, Tag 08.12. Budget aus `tools/tageskennzahlen-schreiblast.mjs` (Läufe 500, PRs 20, Kommentare 80, Commits 30; WARNUNG ab Budget, ALARM über dem Doppelten).

| Identität | Läufe | PRs | Kommentare | Commits | Dispatches |
|---|---|---|---|---|---|
| Personenkonto | 418 | 15 | 41 | 28 | 115 |
| Daten-App | 760 | 25 | 1 | 24 | 289 |
| github-actions[bot] | 177 | 3 | 114 | 29 | 174 |
| claude[bot] | 0 | 0 | 0 | 0 | 0 |
| **Summe** | 850 (Gesamtzahl) | 43 | 156 | 81 | 578 |
| **Budget** | 500 | 20 | 80 | 30 | – |
| 05.12. (Summe, letzter gemessener Tag) | 1282 | 108 | 306 | 155 | 775 |

Läufe 850/500 liegen im WARNUNG-Bereich, PRs 43/20, Kommentare 156/80 und Commits 81/30 über dem Doppelten (ALARM). Gegenüber dem 05.12. sind alle deutlich gesunken (Läufe −34 %, PRs −60 %, Kommentare −49 %, Commits −48 %, Dispatches −25 %; eigene Rechnung). Für 06. und 07.12. gibt es keine Schreiblast (das Skript misst sie nur für gestern und heute).
