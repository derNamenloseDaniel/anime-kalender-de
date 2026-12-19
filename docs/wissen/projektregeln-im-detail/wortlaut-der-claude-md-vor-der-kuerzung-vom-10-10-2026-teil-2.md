<!-- Fortsetzung von „Wortlaut der CLAUDE.md vor der Kürzung vom 10.10.2026“ (Teil 2 von 7), Teil 1: wortlaut-der-claude-md-vor-der-kuerzung-vom-10-10-2026.md -->
### Vor dem Commit (Ergänzungen)

Zusätzlich vor dem Push, was die CI zusätzlich fährt: `check:ansichten` und `check:panel` bei Änderungen an `web/src`, `check:handbelege` nach einem Bau bei geänderten oder umgehängten Belegen. Jeder rote Lauf ist eine Mail an Daniel.

- Auch ein reiner Daten-Commit läuft durch `check:logic`; Schwellen nie auf den Messwert des Augenblicks senken.
- Eigenschaften, die `pruefeErgebnis()` prüft, beim Anlegen setzen — die Prüfung läuft mitten im Bau, nicht am Ende.
- Ein lokaler `npm run data:build` stoppt am Cache-Abbruch („N Titel würden fallen"), erreicht die Prüfungen aber vorher; danach die erzeugten Dateien mit `git checkout` zurücksetzen.
- Jedes `tsc` braucht `--noEmit`; `check:worker` nicht weglassen (eigenes tsconfig); `check:hooks` prüft React-Hook-Regeln, die `tsc` nicht sieht.
- Mess- und Versuchsläufe enden mit Exit 0 statt rot.
- `daniel-zum-abarbeiten/` steht in `.git/info/exclude` (gemeinsam für alle Worktrees). Eine neue Liste dort wird von `git add` still übergangen und fehlt dann im PR: mit `git add -f daniel-zum-abarbeiten/listen/<name>.md` hinzufügen (bereits getrackte Dateien ändert `git add` normal; 13.10.2026).
