# Kosten, Messgröße, Rechnerlast, ein Schreiber je Datei

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Last-, Kosten- und Kollisionsfragen.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

- **Bericht eines Bauers: zuerst den Prüfer starten, dann alles andere (15.10.2026).** Lehren verankern und `stand.md` nachführen kommen danach. Gemessen 09.–14.10.: zwischen Bericht und nächster Nachricht des Dirigenten lagen 96-mal im Median 8,3 min, zusammen 22 h.
- **Rechnerlast ist eine harte Grenze** (Daniel, 10.10.2026 15:56: Snipping Tool brauchte >10 s, 77 `chrome-headless-shell`, über 20 `node`; Befund `__assets/notes/prozess-analyse-2026-10-10.md`): Höchstens **zwei schwere Agenten gleichzeitig** (schwer = Vollbau, `bau-vergleich`, `check:vor-commit`, `check:ansichten`/`check:panel`/`check:install` mit Playwright, mehrere Browser); leichte (Lesen, Recherche, Daten-YAML, Mod-Code) dürfen daneben laufen. Weitere schwere Aufträge **warten in der Warteschlange** (in `stand.md` „In Arbeit“ als Warteschlange), bis ein schwerer endet. Parallele Playwright-/Wiederholungsläufe nie über 2 gleichzeitig (nicht „4 × 4“, nicht „12 parallel“); Wiederholungsmessungen seriell. Vor dem Start eines schweren Agenten kurz `tasklist` auf `chrome-headless-shell` > 20 oder `node` > 15 prüfen: dann warten. Prüfer und Bauer im selben Auftrag auf diese Grenze hinweisen.
- **Ein Schreiber je geteilter Datei, nicht nur je Worktree** (Daniel, 13.10.2026: „sollte nicht alles 1 bauer machen?“): An der Erweiterung (`extension/`) arbeitet immer nur ein Bauer zur Zeit — jeder Auftrag fasst oft `melder.js` und die Sandkasten-Ladelisten an, zwei parallele PRs kollidieren dort sicher. Ein Folgeauftrag baut auf dem offenen Branch auf (Basis = Branch des offenen PR, nach dessen Merge rebasen) oder wartet in der Warteschlange. Gilt genauso für andere Dateien, die jeder Auftrag eines Bereichs anfasst.
- **Stapel-PR (Basis ≠ main) bekommt keine PR-Kette** (`pr-pruefung.yml` nur `branches: [main]`, 06.11.2026, PR 3041): Auftrag nennt das gleich; Checks und CI-Prüfer erst nach `gh pr edit <PR> --base main` nach dem Merge der Basis.
- **Konflikt-Auftrag verlangt nach dem Merge `tsc --noEmit` und bei Prüflisten `node tools/pr-vorpruefung.mjs`** (06.11.2026, PR 3029/3018): `merge-tree` zeigt nur Textkonflikte; ein entfernter Export bricht still eine Datei, die main neu brachte, und eine Konfliktlösung in `tools/check-*-liste.txt` kann die Sortierung brechen (3018 drei Stunden rot).
- Gestartete Agenten stehen in `stand.md` unter „In Arbeit“ und in der Leiste (Footer abgeschafft 08.10.2026).
- Auftrag, der Daten an fremde Dienste schickt (z. B. DeepSeek für Massenarbeit, Schlüssel in `my_secrets.md`, vorher `ai_agent_tools.md`): nur öffentliche Inhalte, nie Secrets oder personenbezogene Daten.

## Kosten und Messgröße

Jeder Agent hat eigene Tokens: Das Muster spart **Hauptkontext**, nicht Gesamtverbrauch. Es lohnt sich bei Arbeit, die viel Kontext frisst und wenig Ergebnis liefert (Lesen, Suchen, Messen, große Diffs); nicht für Handgriffe von drei Aufrufen. Messgröße: Kontext der Hauptsitzung nach einem Arbeitsblock (Hook-Zeile `[Kontext: …]`, Skill `sitzungsschnitt`) im Vergleich zu früheren Blöcken.
