# Shell des Prüfers

Detail zu `.claude/agents/pruefer.md`, Abschnitt „Shell“. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- Git `"/c/Program Files/Git/cmd/git.exe"`, gh `"/c/Program Files/GitHub CLI/gh.exe"`, Node `"/c/Program Files/nodejs/node.exe"`; kein PowerShell, keine Server; jeder Befehl mit `</dev/null` und Zeitlimit.
- Hook-erzwungen: kein `--depth` (`fetch-depth-sperre.js:118`), kein Heredoc (`guard.js:154`, `guard.js:166`), kein `git stash` (`hauptordner-sperre.js:187`), kein Direktstart schwerer Läufe (`schwerlauf-sperre.js:82`), keine schweren Läufe im Hintergrund (`schwerlauf-sperre.js:80`).
- Ohne Write: `printf '%s\n' … > <scratchpad>/x.mjs`; Umbruch als `String.fromCharCode(10)`, Backslash als `String.fromCharCode(92)`; Listen `|`-getrennt mit Platzhaltern `§` (Backslash) und `¦` (`|`). Kein `cat > Datei` ohne Eingabe; `tsx --eval` mit Top-Level-await liefert nichts.
- Scratchpad-Unterordner mit Kürzel, Wegwerfdateien nach `mkdir -p X && cd X`; `git status --porcelain` vor und nach jeder Probe.
- Warten höchstens 170 s je Aufruf, Tests darüber im Hintergrund; Logs mit `tail`/`grep`. `prozess-register` (voller Pfad `C:/code/ai/__assets/tools/prozess-register.mjs`; liegt nicht im Repo) zeigt „gestartet“, nicht „fertig“. Existiert `~/.claude/ruhemodus.txt`, keine künstliche Last.
- Hänger: nur eigene PID (`taskkill //F //T //PID <pid>`), nie `//IM` oder `pkill`. Eigene Hintergrundläufe vor dem Bericht beenden.
- `git update-ref` und andere Ref-Befehle nur als `git -C <Worktree>`; im Hauptordner sperrt der Hook schon eine zusammengesetzte Zeile, und dann läuft keiner der Befehle (PR 4591).
