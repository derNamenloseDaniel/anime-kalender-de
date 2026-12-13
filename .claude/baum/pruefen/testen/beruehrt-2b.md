# Vor dem ersten Push, je nach Berührung (2b)

Fortsetzung der Tabelle aus `.claude/baum/pruefen/testen/beruehrt-2.md`; Ergänzungen der Nacht 12./13.12.2026 (N-361). Die Zeilen dort bleiben gültig, diese schärfen sie.

| Berührt | Lokal fahren |
|---|---|
| Test mit einem Pfad unter `data/cache/` als Literal (ergänzt die Zeile „`tools/*.mjs` mit `data/cache/`“ in beruehrt-2) | die Zeile gilt auch für Tests, nicht nur für `tools/*.mjs`: ein solches Literal macht `check-cache-abhaengigkeit` rot (PR 6734); der Wächter wird nie durch zusammengesetzte Pfade umgangen: Tests schreiben nur in einen Temp-Ordner; nimmt ein Werkzeug einen Pfad unter `data/cache/` als Vorgabe, gehört er mit Schreiber und Häufigkeit in `data/cache-register.json` (Beleg: `meldungskopie` fehlt dort, obwohl `tools/meldungskopie.mjs` und `tools/worker-rohfolgen-rettung.ts` ihn nutzen). Befehl genau wie die Kette (`check:wachen` in `package.json`): `node tools/check-cache-abhaengigkeit.mjs`; Fundstellen: `git grep -n "cache-register\|check-cache-abhaengigkeit" .github tools package.json` |
| `tools/mutationen/` oder Anker (ergänzt die Zeile gleichen Namens in beruehrt-2) | vor dem Push `git grep -n "<dateiname>"` auf jeden Dateinamen, den ein neuer `suche`-Text wörtlich trägt; Wächter, die Nennungen zählen, fahren: `node tools/logik-beleg.test.mjs` zählt jede Nennung eines Dateinamens, auch im Anker (PR 6722) |
| Test, der ein Werkzeug mit Schreibziel als Kindprozess startet | eigenes `cwd` bzw. Ziel in einem Wegwerf-Ordner vorgeben, nie den Worktree: ein Mutant „läuft beim Import“ schrieb sonst mit echtem `gh` in eine echte Datei des Worktrees (`tools/kennzahlen/wochen-pruefer.json`, PR 6737); danach `git status --porcelain` gleich wie vorher |
