## Vor dem Commit

```bash
npm run check:vor-commit
```

Agenten fahren `check:vor-commit` nicht lokal, die PR-Prüfkette tut es (F40, 19.10.2026; lokal nur berührte Tests und `tsc --noEmit`, Ablauf in `.claude/agents/bauer.md`); die Kette fährt seit 18.11.2026 nur den schnellen Kern, die langsamen Prüfungen aus `tools/pruefung-ort.json` laufen nachts (`nacht-pruefung.yml`, `npm run check:nachts`) und bei Berührung ihrer Dateien lokal beim Bauer. Prüfer nach Risiko: `node tools/pr-stufe.mjs <PR>` (Stufe 0 ohne eigenen Prüfer-Agent, der CI-Prüfer prüft schlank; Details im Volltext). Nach Generatorlauf **alles** stagen. Lokal zusätzlich nur `check:handbelege` (bei geänderten Belegen); `check:ansichten`/`check:panel` laufen in der Kette als PR-Aussehen. Jedes `tsc` mit `--noEmit`. Mess-/Versuchsläufe enden mit Exit 0.
Bei Änderungen unter docs/ vor jedem Push `node tools/md-groesse.mjs` (Anlass 17.12.2026: PRs 7130, 7142, 7144, 7145 rot, weil betrieb.md/maengel.md wuchsen).
