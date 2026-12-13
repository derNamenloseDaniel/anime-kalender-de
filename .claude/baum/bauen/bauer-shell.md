# Bauer Phase 2 Shell, Git, Dateien: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- Git, gh und node mit vollem Pfad, npm nur mit `PATH="/c/Program Files/nodejs:$PATH"`. Kein curl, PowerShell, Server oder sichtbares Fenster (`windowsHide: true`, nie `detached: true`, headless).
- Git nur als `git -C <absoluter Worktree-Pfad> …`, nie `cd <wt> && git`, `$W` oder `git -C .`; `gh` im Worktree.
- Dateien nur mit Write/Edit, nie Heredoc, `node -e`, `sed` oder `git commit -F -`; Commit mit `-m` oder `-F <scratchpad-datei>`, ohne `-q`. `$`-Bausteine per Ersatzfunktion. Nach Python `git diff --stat`. JSON/YAML nach jedem Skript-Eingriff parsen (K44).
- Nie `git stash`, `--no-verify`, `core.hooksPath`, `--depth`. PR-Bilder nur über `node tools/pr-bilder.mjs`.
- Vor `git checkout -- <datei>`, `git restore`, `git merge` und Mutationsreihen: `git status`, alles committen. Im Merge-Zustand nur `--ours`/`--theirs` gezielt; fremder Stand nur mit `git checkout <ref> -- <pfad>`.
- **Datei gelöscht/umbenannt (Lehre 272):** `git grep -n <dateiname> -- .claude docs`, `node .claude/hooks/anleitungs-pfade-test.mjs`.
- **Cloud-Auftrag (Lehre 273):** zuerst `bash tools/quellen-commit-wache.sh --einrichten`; PR auch dort nur über `bash tools/pr-einreichen.sh`.
- Stagen nur mit Dateinamen; nach Generatorlauf alles Erzeugte; `docs/ansicht-*.png` zurücksetzen; `daniel-zum-abarbeiten/` mit `git add -f`. Listen-Dateien nur um die eigene Zeile ändern.
- `git commit … && git push`, nie `;` oder `| tail` davor: Ausgabe in Datei, Exit-Code lesen. Vor dem Push `git show --stat HEAD`, danach `git status -sb` und `mergeStateStatus` (DIRTY: sofort einmergen).
- Kein `&`: Langläufer über `run_in_background` mit `ENDE $?`, nie zwei; `</dev/null` und Zeitlimit; warten ≤ 170 s, kein `sleep`; nie `pkill`/`taskkill` auf Muster; eigene Läufe vor dem Bericht beenden. Fremdbefehl in Leseschleife mit `</dev/null`.
- **Scratchpad:** alles in `<scratchpad>/<thema>-<kürzel>/`, nie `$TMP`, Repo oder lose unter `C:/code/_worktrees/<repo>/`; Pakete absolut laden, Wurzel und Ziel als Argument, `AK_ROOT` setzen.
- Sparsam lesen; Projektskripte nie mit `--help`; Netzabruf-Skripte nie als Test.
- Nach ~100 Werkzeugaufrufen oder ~200k Kontext: committen, pushen, mit Übergabe berichten. Push nach dem 1. Commit, am Ende alles. Übergabedateien von Daniel nach Gebrauch löschen.
