# Git und Projekte

**Auto-Commit & Push** nach verifizierter Änderung, ungefragt — außer Daniel sagt im Einzelfall
anders. Kein Force-Push auf main, kein `--no-verify`, kleine Commits, vorher `git status` und
Diff ansehen.

**Zweigname = `<kategorie>/<thema>`** (Daniel, 10.12.2026, „machen“): Vorsatz aus den Wörtern, die Commits tragen, nie Planungsbegriffe (task, story). Die Liste steht allein in `tools/zweig-kategorien.mjs` (Bauer und Dirigent: feat, fix, data, pipeline, ci, config, docs, test, refactor, chore; Automatik nur von Werkzeugen und Bots: prtext, patchnotes, daten, bilder, notbetrieb). `tools/pr-einreichen.sh` lehnt jeden anderen Vorsatz ab, `tools/cloud-abgabe.mjs` ebenso die Zeile `zweig:` in `pr.md` (Exit 2); Standard-Code-Zweig der Abgabe bleibt `fix/<auftrag>`. Falscher Name: `git branch -m <kategorie>/<thema>`. Kategorie ergänzen = nur die Quelle ändern, nie hier eine zweite Liste führen.

**Ziel-Tag je PR** (Daniel, 13.12.2026: „jeder task ein tag“): `tools/pr-einreichen.sh` und `tools/cloud-abgabe.mjs` setzen das Label `ziel-<daten|autonomie|fehlerfrei|schnell-live|keins>`, abgeleitet aus dem Zweig-Vorsatz (`ZIEL_JE_KATEGORIE` in `tools/zweig-kategorien.mjs`). Dient die Arbeit einem anderen Ziel, `PR_ZIEL=<ziel>` vor `pr-einreichen.sh` setzen; ein unbekannter Wert bricht vor dem Push ab. Der Ziele-Kasten des Mods `arbeitsliste` liest die Labels über den Hook `.claude/hooks/ziele-prs.js` (Zeile „zuletzt“, Kugelfarbe); Aufgaben in `stand.md` tragen ihr Ziel im Kennzeichen.

**Neues Repo mit mehr als ~1 h echter Arbeit** → `TODO.md` mit dem Hinweis, es ins Portfolio
einzutragen (Projects-Daten des Portfolio-Projekts); kein Sofort-Eintrag.

**`status.md` je Projekt** mit Warteschlange („In Arbeit" > „Queue" > „Zu besprechen" > „Warten
auf Feedback"), Erledigtes sofort ins Archiv; ohne Projekt `C:\code\ai\status-<session-id>.md`.

**Zeilenenden LF** per `.gitattributes` (`* text=auto eol=lf`, CRLF für `*.bat`, `*.cmd`,
`*.ps1`); fehlt sie, als eigener Commit mit `git add --renormalize .`. Nie nebenbei Zeilenenden
einer Datei umstellen.

**Worktrees abbauen** (Daniel, 04.12.2026, „E140 dauerhaft ja“): Worktrees, deren Zweig
vollständig auf origin liegt, baut Claude ohne Rückfrage ab. Ungepushte Commits oder
uncommittete eigene Arbeit sind damit nicht gemeint; Sicherheitsfilter und Hooks bleiben, wie
sie sind.

Projektspezifische Regeln stehen in der jeweiligen `CLAUDE.md`.
