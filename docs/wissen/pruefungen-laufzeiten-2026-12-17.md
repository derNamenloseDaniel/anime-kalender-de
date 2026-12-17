# Laufzeiten PR-Kette und Deploy, 16./17.12.2026: Messung und Umbau

Quelle: Actions-REST-API (`actions/runs/<id>`, `actions/runs/<id>/jobs`, Job-Logs), Stand 17.12.2026 19:30 Berlin. Wandzeit = `run_started_at` bis zum letzten
`completed_at` eines nicht übersprungenen Jobs; Schlange = Job `created_at` bis `started_at`. Stichprobe: die 50 jüngsten PR-Ketten mit Ergebnis success/failure
(16.12. 18:50 bis 17.12. 19:10), die 50 jüngsten Deploy-Läufe mit Ergebnis (darunter 20 rote durch den abgelaufenen Warnungs-Eintrag, behoben in #7088).
Mess-Skripte lagen im Scratchpad. Vorgänger: `pruefungen-laufzeiten-2026-11-21.md`.

## Vorher: PR-Kette (n = 50, davon 7 mit Aussehen-Jobs)

| | Median | p90 |
|---|---|---|
| Wandzeit, typischer PR (ohne Aussehen, n = 43) | 8,8 min | 34,3 min |
| Wandzeit mit Aussehen (n = 7) | 18,5 min | 37,5 min |

| Job | Dauer Median | p90 | Schlange Median | p90 |
|---|---|---|---|---|
| Kette – Workflows 2 | 6,6 min | 8,2 | 0,1 | 12,3 |
| Kette – Workflows | 5,5 | 6,8 | 0,1 | 17,5 |
| Kette – Logik 2 | 5,0 | 5,6 | 0,1 | 15,3 |
| Kette – Logik 1 | 4,4 | 5,2 | 0,1 | 11,3 |
| Kette – Bau und Installation | 3,9 | 4,2 | 0,1 | 12,5 |
| PR-Datenbau | 3,7 | 5,0 | 0,1 | 16,8 |
| Kette – Daten, Erweiterung, Belege | 3,0 | 3,5 | 0,1 | 17,5 |
| Kette – Typen und Worker | 1,8 | 2,9 | 0,1 | 17,4 |
| Kette – Umfang | 0,3 | 0,5 | 0,1 | 1,8 |
| PR-Prüfkette (Sammeljob) | 0,3 | 0,6 | 0,1 | 1,5 |
| PR-Aussehen – Ansichten | 15,6 | 16,4 | 1,1 | 14,7 |
| PR-Aussehen – Bühne-Basis | 12,2 | 13,0 | 2,9 | 16,8 |

Größte Schritte: `check:tests-2` 337 s (p90 441), `check:tests-1` 263 s, `check:logic-2` 248 s, `check:logic-1` 206 s; Checkout je Job 16 s, `kette-einrichten`
26 s (davon `playwright install-deps` 13,5 s, Caches je 4–5 s, `setup-node` 3,5 s). Jeder der 19 Aussehen-Jobs baut selbst (65–88 s).

**Befund:** Der Median liegt unter 10 min, das p90 nicht. Das p90 kommt aus der Runner-Schlange (12–17 min im p90 bei jedem Job): bis zu 20 gleichzeitige
Jobs im öffentlichen Repo, eine Kette belegt 10, ein Aussehen-PR 29. Auf dem kritischen Pfad lag `tests-2`: `uhr-in-tests.test.mjs` (95–147 s) stand nicht in
der Liste `LANGSAM` vom Oktober und startete alphabetisch spät, Summe der Testdauern 1117 s gegen 1364 s je Teil.

## Vorher: Deploy (n = 50; 30 mit `deploy_hart` grün)

| | Median | p90 |
|---|---|---|
| Zeit bis live (Laufstart bis `deploy_hart` fertig), ohne Herkunftstreffer (n = 26) | 11,2 min | 13,5 min |
| … mit Herkunftstreffer (Bau der Kette ausgeliefert, n = 4) | 2,1 min | |
| Wandzeit Lauf (mit `abschluss`) | 10,3 min | 15,8 min |

| Job | Median | p90 |
|---|---|---|
| zusicherungen | 7,8 min | 10,2 |
| pruefen | 4,9 | 9,9 |
| abschluss (nach dem Deploy) | 3,7 | 4,3 |
| build | 2,2 | 2,6 |
| deploy_hart | 1,1 | 1,7 |

Größte Schritte: „Zusicherungen prüfen“ 414 s (darin `check:logic` voll in einem Job, ≈ 490 s an zwei Logs), „Workflow-Dateien prüfen“ 243 s (p90 542),
`npm ci` 24 s je Job, „Vollständig auschecken“ 26 s je Job. Herkunftstreffer nur 4 von 50: die meisten Deploys stößt der Bestandsbau nach Bot-Commits an,
deren Baum die Kette nie gebaut hat.

**Verworfen:** Beleg „Kette war für diesen Code-Abdruck grün“ statt Deploy-Prüfung. 50 von 66 Bot-Commits auf main bewegen Pfade, die der Abdruck zählt
(`data/termine-verpasst.json`, `data/crunchyroll-*.json`, `data/tv-programm.json`), der Beleg griffe selten. Dafür müsste `check:logic` diese Dateien sperren
wie `public/data` (`tools/bestand-sperre.cjs`); offen.

## Umbau (PR „Prüfkette und Deploy schneller“)

1. Teilung nach Messdauer (`tools/tests-teil.mjs`, Tabelle `tools/pruef-dauern.json`, auffrischen mit `node tools/pruef-dauern.mjs`): längste zuerst auf
   den leichteren Teil, im Pool längste zuerst. Modell mit den Messwerten: Testteile 1241/1241 s statt 1117/1364 s, längster Teil ≈ 311 s statt ≈ 461 s.
   `check:logic` druckt in der CI alle Dauern als eine Zeile (`check:logic Dauern: {…}`), damit die Tabelle vollständig wird.
2. `scope` und Sammeljob mit Sparse-Checkout ohne fremde Blobs: im Teilklon 2,4 s statt 16 s.
3. Deploy: `pruefen` als Matrix mit 3 Teilen (Tests `--teil k/3`, Erweiterung nur in Teil 3), `zusicherungen` mit 4 Teilen (`check:logic --teil k/4`),
   `node_modules` aus dem Cache statt `npm ci`. Erwartet je Teil ≈ 3–4 min, Zeit bis live ≈ 4,5 min (Schätzung aus den Schrittzeiten, gemessen erst nach dem Merge).

Messung nachher: Kommentare an PR 7138 (Ketten-Läufe des PR); Deploy erst nach dem Merge messbar. Erster Lauf: `check:tests-2` 271 s, `check:tests-1` 196 s, `check:logic-2` 182 s, `check:logic-1` 174 s, Checkout `Kette – Umfang` 3 s.
