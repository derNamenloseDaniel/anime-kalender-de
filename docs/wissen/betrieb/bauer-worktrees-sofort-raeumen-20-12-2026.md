## Bauer-Worktrees sofort räumen (20.12.2026, Frage des Orchesters 06:39)

Anlass: In der Nacht zum 20.12. standen die Plätze des Orchesters rund fünf Stunden still, weil fertige Bauer-Worktrees liegen blieben und neue Bauer keinen Platz bekamen.

- **Wann:** direkt nach dem Schlussbericht des Bauers, nicht erst bei Platzmangel.
- **Bedingung:** `git status --porcelain` ist leer und `git rev-list origin/zug..HEAD` ergibt 0. Dann ist nichts Ungesichertes im Worktree.
- **Sperre:** Die Agenten-Sperre eines beendeten Agenten hebt `git worktree remove -f -f` auf.
- **Mit eigenem Commit:** Es gilt weiter E153/E157/E162: abbauen erst, wenn der Kopf in `origin/<zweig>` liegt oder ein PR ihn trägt.

Gilt für Orchester und Dirigent gleich; Ort der Worktrees: `.claude/worktrees/` (entsteht erst zur Laufzeit, im Repo noch nicht angelegt) bzw. `C:/code/_worktrees/anime-kalender-de/`.
