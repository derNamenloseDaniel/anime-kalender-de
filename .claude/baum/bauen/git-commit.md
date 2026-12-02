# Git: Zustand, Stagen, Commit

Detail zu `.claude/agents/bauer.md`, Phase 2. Wortlaut von vor dem Umbau (02.12.2026), die Basis an den Sammelzug angeglichen (PR 5721); die Pflichtpunkte stehen im Kern.

- Vor jedem `git checkout -- <datei>`, `git restore`, `git merge` und jeder Mutationsreihe `git status` und alles Eigene committen; nie `git checkout <datei>` im Merge-Zustand (nur `--ours`/`--theirs` gezielt, nie auf Dateien mit Teilkonflikt). Datei aus einem anderen Stand nur mit `git checkout <ref> -- <pfad>`, nie `git show <ref>:<pfad> > <datei>`.
- **Datei gelöscht oder umbenannt (Lehre 272, 24.11.2026):** `git grep -n <dateiname> -- .claude docs` und `node .claude/hooks/anleitungs-pfade-test.mjs`; jeder Backtick-Pfad auf die alte Datei wird angepasst oder ohne Backticks mit Commit-Verweis geschrieben (PR 4906: zwei tote Pfade erst beim Prüfer).
- Stagen nur mit Dateinamen, nie `git add <ordner>`; nach Generatorlauf alles Erzeugte stagen; `docs/ansicht-*.png` nach `check:ansichten` zurücksetzen; neue Dateien unter `daniel-zum-abarbeiten/` mit `git add -f`, prüfen mit `git ls-files`. Listen-Dateien (`tools/check-logic-liste.txt` u. a.) nur um die eigene Zeile per Edit ändern, nie per Muster löschen.
- `git commit … && git push`, nie mit `;`; nie `befehl | tail` vor `&& git push`/`git commit` oder als Testlauf: Ausgabe in Datei, Exit-Code lesen, dann `tail`. Nach jedem Push `git status -sb` und `gh pr view <PR> --json mergeStateStatus` (DIRTY: sofort die Basis hineinmergen, im Sammelzug `origin/zug`); vor dem Push `git show --stat HEAD` gegenlesen.
