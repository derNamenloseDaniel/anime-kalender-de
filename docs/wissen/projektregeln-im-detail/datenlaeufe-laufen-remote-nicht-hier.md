## Datenläufe laufen remote, nicht hier

Daniel am 24.08.2026: „stoß die läufe ab jetzt immer remote an, damit das herunterfahren kein
absturz der läufe bedeutet."

Jeder Lauf, der Daten holt oder schreibt, wird über GitHub angestoßen:

```bash
gh workflow run <datei>.yml --repo derNamenloseDaniel/anime-kalender-de [-f budget=240]
```

Er läuft dann auf GitHubs Rechnern, committet selbst, überlebt jedes Herunterfahren und ist
später im Verlauf nachlesbar. Ein lokaler Lauf hat nichts davon: Er stirbt mit dem Fenster,
und was er geholt hat, liegt unversioniert herum.

**Ausgenommen sind nur Läufe, die nur hier funktionieren:**

- `tools/cr-zugang-holen.mjs` — braucht eine deutsche IP, sonst kommt der US-Katalog
- Prüfläufe ohne Netzzugriff (`check:*`, `typecheck`, `build`) — sie schreiben nichts und
  gehören vor jeden Commit
- eine einzelne Messung zur Fehlersuche, die nichts in den Bestand schreibt

**Und was ohnehin nach Plan läuft, wird nicht von Hand angestoßen.** Die vier Workflows decken
den Regelfall ab; ein Lauf von Hand ist die Ausnahme für einen Nachzügler oder ein Kontingent,
das sonst verfällt. *(Stand 12.12.2026: Wie viele „vier Workflows“ das 24.08.2026 waren, ist hier nicht belegt. Heute starten die Zeitpläne vom Cloudflare-Wecker, `shared/weckplan.ts` und `worker/src/wecker.ts`; in `.github/workflows/` tragen nur noch sechs Dateien einen eigenen `schedule:`-Block: `d1-verbrauch`, `daten-auf-abruf`, `delta-wache`, `wecker-wache`, `wochen-pruefer`, `zweige-aufraeumen`. Maßgeblich ist `betrieb.md`, „Stunden-Wecker über Cloudflare“.)*
