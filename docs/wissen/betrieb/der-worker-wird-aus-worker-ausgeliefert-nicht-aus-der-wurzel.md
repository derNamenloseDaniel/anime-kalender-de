## Der Worker wird aus `worker/` ausgeliefert, nicht aus der Wurzel

```
cd worker && npx wrangler deploy --config wrangler.toml
```

**Ausliefern macht seit dem 24.12.2026 `newsletter-ausliefern.yml`** nach jedem Push auf `main`, der Worker-Code
ändert ([Einzelheiten](newsletter-worker-liefert-sich-selbst-aus-24-12-2026.md)). Den Befehl oben braucht nur noch,
wer bei einem Ausfall von GitHub von Hand ausliefern muss, dann aus dem Stand von `origin/main`.

**Aus der Wurzel bricht es ab**, und die Meldung führt in die Irre: „The
`assets` property in your configuration is missing the required `directory`
property" (29.08.2026) — und **`cd worker` allein genügt nicht**, das `--config` gehört dazu. Bis 17.10.2026 fand wrangler sonst die Wurzel-`wrangler.jsonc`
der **Web-Anwendung**; seitdem heißt sie `wrangler.web.jsonc` (nur Assets, kein `main`, keine Bindung,
Wächter `tools/web-hosting.test.ts`), ohne `--config` findet wrangler in der Wurzel keine Config. Der Newsletter-Worker hat seine eigene
Konfiguration in `worker/wrangler.toml`, mit `main`, Cron und D1.

Zwei Konfigurationen in einem Repo sind kein Versehen: Die Wurzel liefert die
Seite aus, `worker/wrangler.toml` den Dienst dahinter. Verlässlich entscheidet
nur der ausgeschriebene `--config`, welche gilt — der Aufrufort allein tut es
nicht.
