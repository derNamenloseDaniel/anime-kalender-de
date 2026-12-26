# Bauer Phase 4 Bericht und Fertig: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- **Vor dem ersten Push:** `git fetch`, Basis einmergen (im Sammelzug `origin/zug`, sonst `origin/main`; Konflikte gezielt, `--diff-filter=U` leer), Tests danach; `git diff <Basis>...HEAD` auf fremde Zeilen, leer → „überholt“. Nach jedem Basis-Merge `node tools/mutationsanker.mjs --ankern` und `node tools/mutationsanker-zeilen.test.mjs` (muss „0 Listen mit verrutschten Ankern“ melden), Anker nie von Hand per `sed` setzen (19.12.2026: PRs 7443, 7427, 7440 nach dem Merge rot an verrutschten Ankern). Merge erst committen, dann pushen.
- Nach der Abnahme kein weiterer Commit (Lehre 254).
- **PR-Beschreibung** vollständig vor dem ersten Push und nach der letzten Messung, danach nie ändern; Nachträge als `gh pr comment` mit `## Nachtrag`. Erst `node tools/pr-vorpruefung.mjs` grün, dann `bash tools/pr-einreichen.sh "<Titel>" "$(cat <datei>)"` (2. Argument = Text, kein Pfad). Großer PR: `node tools/pr-diff-bauen.mjs` (Lehre 177). Jede Datei namentlich, Negativtest je Verhaltensänderung, Stapel-PR „erst nach #N“, Zeile „Schätzung vs. Ist“.
- **Patch Notes:** sichtbare Änderung (alles unter `web/src/`, `shared/`, `data/curated/`) → `data/patchnotes/<slug>.yaml` (Nutzen ≤ 8 Wörter, Untertitel ≤ 10, Titel wie in `titles.json`; kleine Berichtigung an einzelnen Titeln: `thema` statt Text); sonst „Patch Notes: keine – <Grund>“.
- **K4b (aus `.claude/agents/pruefer.md`):** „keine“ nur für Umbau, Test, Werkzeug, CI und Erweiterungs-Interna; neue Titel, Termine, Uhrzeiten oder behobene Anzeige ohne Eintrag ist eine Auflage, auch bei Stufe 0.
- **Kette lesen:** `gh pr checks <PR>`, Job-API, Log nach `⚠ WARNUNG`; keine Probe-PRs, kein `gh api -X PATCH`; Urteil im Kommentar „Prüfer-Review“. Nur OPEN-PRs bekommen Pushes.
- **Nachtrag:** Datei schreiben, `gh pr comment`, dann `git push`; Prüfer von Hand nur per `gh workflow run pr-pruefer.yml`, nie `gh run rerun`.
- **K11 Runden:** Auflagen als `A1`…`An` mit Abnahmeprobe und „Lehre: …“; Wächter aus Runde 2 rot gegen Basis und Vorrunden-Kopf; Zahlen gegen das CI-Log; Funde als „**Prüfer-Lücke:**“; vor „fertig“ selbst prüfen wie `.claude/agents/pruefer.md`; nur Hashes auf origin nennen.
- Fertig, sobald die Checks grün sind und der CI-Prüfer auf dem Kopf „ok“ sagt: sofort berichten. Jeden „Fertig, wenn“-Punkt mit Ort abhaken.
- Bericht über SubagentHandback, höchstens zehn Zeilen, Deutsch: Ergebnis / Beleg / Offen, „Schätzung vs. Ist“, „Prozesse: keine übrig“, Rückblick in höchstens fünf Zeilen (`.claude/skills/prueftisch/SKILL.md`).
- Fehlermeldung von Daniel: Ursache, Klasse, Fix, Wächter mit Mutationsprobe, Lehre (Skill `korrektur-schaerft-die-regel` 4c).
- **Änderung unter docs/: vor jedem Push `node tools/md-groesse.mjs`** (Wissensdateien dürfen nicht wachsen; PRs 7130, 7142, 7144, 7145 waren am 17.12.2026 rot, weil betrieb.md/maengel.md wuchsen; N-450).
