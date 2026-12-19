<!-- Fortsetzung von „Ein laufender Datenlauf committet den Stand von seinem Start“ (Teil 2 von 2), Teil 1: ein-laufender-datenlauf-committet-den-stand-von-seinem-start.md -->
**Pre-commit prüft gestagte Patch Notes (12.10.2026).** Derselbe Hook (`bash tools/quellen-commit-wache.sh --einrichten`, schreibt jetzt
über `git rev-parse --git-path`, geht also auch aus einem Worktree) ruft `tools/patchnotes-gestagt-pruefen.mjs`: bei gestagten
`data/patchnotes/*.yaml` gültiges YAML und das Schema aus `shared/patchnotes.ts` (dieselbe Prüfung wie `pipeline/check-patchnotes.ts`,
gelesen wird der Index). Anlass: ein Doppelpunkt im Untertitel fiel erst in `check:vor-commit` auf. Ohne gestagte Patch Notes endet
das Werkzeug nach einem `git diff` (≈ 0,1 s), mit ihnen ≈ 0,2 s (gemessen 12.10.2026); Test `tools/patchnotes-gestagt.test.mjs`.
Zweige ohne das Werkzeug überspringen es, der Hook liegt für alle Worktrees im gemeinsamen `.git/hooks/`. Nach dem Merge einmal
`bash tools/quellen-commit-wache.sh --einrichten` im Hauptordner ausführen, sonst bleibt der alte Hook ohne die Prüfung.
**Auch verschluckte Leerzeichen (02.11.2026):** derselbe Hook ruft `tools/leerzeichen-gestagt-pruefen.mjs` (Regel und Meldung von
`pipeline/check-leerzeichen-gleich.ts`, nur gestagte Quelldateien aus dem Index, ≈ 0,6 s); Test `tools/leerzeichen-gestagt.test.mjs`. Anlass: PR 2690.
**Auch Prüflisten ohne Dubletten (26.11.2026, Sortierpflicht seit 04.12.2026 entfallen):** derselbe Hook ruft `tools/listen-gestagt-pruefen.mjs` (Regel `tools/liste-pruefen.mjs` wie `check:logic`, nur gestagte `tools/check-*-liste.txt`); Test `tools/listen-gestagt-pruefen.test.mjs`. Anlass: Fall 4857, eine Nachbesserung hängte einen Eintrag ans Listenende. Nach dem Merge einmal `bash tools/quellen-commit-wache.sh --einrichten` im Hauptordner.

**Und Privates in `.claude/` (05.12.2026):** Sind `.claude/`-Dateien gestagt, ruft derselbe Hook `tools/claude-global-privat.test.mjs` (0,1 s; Kontoname im Skill-Pfad, private Projektnamen). Anlass: PR 5997, ein Log-Pfad mit Kontoname fiel erst in der CI auf. Prüfung der Hookzeile in `tools/listen-gestagt-pruefen.test.mjs`.

**Vierter Fall, 21.09.2026 — ausgelöst von einem Commit, der gar keine Quelle anfasste.** Während
`bestand-bauen` lief, ging eine Doku-Änderung auf `main`. Der Fernstand hatte sich bewegt, der Lauf
nahm den Rettungsweg und spielte die Erweiterungslisten zurück (in `QUELLEN`), ihre ausgelieferte
Prüfsumme `public/data/pruefliste-stand.json` aber nicht (nicht in `QUELLEN`). Der Deploy wurde rot
(Lauf 35567600545). Seitdem stehen beide Hälften des Generatorschritts in `tools/quellen-liste.sh`.
**Was ein Schritt zusammen schreibt, steht zusammen in `QUELLEN` — oder gar nicht.**

**Und deshalb gehört zu jeder Datenkorrektur eine Zusicherung.** Die Korrektur
allein hält einen Lauf nicht aus; die Zusicherung meldet sich, wenn sie
verlorengeht. Am selben Tag zweimal bewiesen — beim Kanal-Nein und bei den
Prime-Meldungen.
