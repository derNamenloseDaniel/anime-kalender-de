## PR-Kette vor dem Merge nachrechnen (19.10.2026)

**Seit 21.11.2026 (PR 4417, Folge-PR zu Issue 4464) entfernt:** Leser-Regel (`bewegtesGelesen`, Git-Anschluss `pr-nachrechnen-leser-git.mjs`), Kennungsschnitt (`pr-nachrechnen-kennung.mjs`) und Hunk-Rechnung (`pr-nachrechnen-hunks.mjs`); `tools/pr-nachrechnen-leser.mjs` trägt nur noch `ohneKommentare` und `importZiele`. Die Punkte unten zu diesen Regeln sind Geschichte.

Die Kette läuft auf `refs/pull/N/merge`, also gegen main zum Zeitpunkt ihres Starts. GitHub rechnet diesen Ref nicht neu, wenn main weiterkommt (gemessen 19.10.2026: PR 1597 blieb auf Basis `7a466acc8`, während main drei Commits weiterlief, auch nach Abfrage von `mergeable`), und `gh run rerun` nutzt denselben Merge-Commit. Repoweite Grenzwerte (`uhr-in-tests`, `check:umfang`, Design-Klassen) können deshalb im PR grün und nach dem Merge rot sein (1576: 58 → 80 durch einen anderen PR).
