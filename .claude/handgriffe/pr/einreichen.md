# PR einreichen

## Wann
Ein Commit im Worktree `C:/code/_worktrees/anime-kalender-de/<thema>` ist fertig.

## Vorher
- Zweigname `<kategorie>/<thema>`, Kategorie aus feat, fix, data, pipeline, ci, config, docs, test, refactor, chore.
- Zweig auf `origin/zug` aufsetzen (Basis ist `zug`, solange `tools/zug-aktiv.json` an steht): `git fetch -q origin zug && git switch -c <kategorie>/<thema> origin/zug`.
- Ändert der Auftrag nur die Erweiterung (`extension/`, ihr Wissen, ihre Mutantenlisten): Zweig von `origin/main`; das Skript reicht dann von selbst auf main ein.
- Vor dem ersten Commit: `bash C:/code/ai/__assets/tools/worktree-junction.sh <worktree>` (node_modules).
- Commit-Nachricht endet mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Befehle
```bash
cd <worktree> && bash tools/pr-einreichen.sh "<Titel>" "<Text, nennt jede geänderte Datei>"
```

## Erwartet
Ausgabe mit PR-Adresse; der Prüfer-Lauf startet von selbst.

## Fallen
- „Zweigname ohne Kategorie“: Zweig umbenennen (`git branch -m`).
- „N Dateien nicht im Text erwähnt“ mit vielen fremden Dateien: Zweig enthält Commits, die nur auf main liegen. Abhilfe: `git reset --hard origin/zug && git cherry-pick <eigener Commit>`.
- Umbau und Verhaltensänderung nie im selben Commit.
- `--ausnahme` (an zug vorbei auf main) nur bei Ausfall, falschen Daten live, Sicherheit.

## Belegt
14.12.2026 (PR 6871 nach beiden Fallen eingereicht).
