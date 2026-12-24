## Der Newsletter-Worker liefert sich selbst aus (24.12.2026)

**Anlass:** Daniel „F193 ja - permanent lösen“. Der Auto-Modus sperrte `wrangler deploy` vom PC, die Mails standen einen Tag hinter der Seite.

**Ablauf:** Push auf `main` mit Änderungen unter `worker/src`, `worker/wrangler.toml`, `worker/tsconfig.json` oder `shared/` → `.github/workflows/newsletter-ausliefern.yml`. Abonnenten bekommen dadurch keine Mail.

1. **Veraltet?** Hat `main` schon neueren Worker-Code, liefert der Lauf nichts aus. Auch ein erneut gestarteter alter Lauf setzt den Worker so nicht zurück.
2. `npm run check:worker` auf diesem Stand.
3. **Keine offene Migration:** wartet bis zu 12 Minuten auf `d1-migrationen.yml`, danach rot. Eine nicht additive Migration spielt Daniel ein; danach den roten Lauf neu starten („Re-run“).
4. `wrangler deploy` mit der Fassung aus `package-lock.json`, die Kennung des Commits steht als Nachricht an der Fassung.
5. **Probe** an `/health`, sechs Versuche. Scheitert sie: `wrangler rollback` auf die vorige Fassung, erneute Probe, Lauf rot. Im Worker stecken auch der Wecker der Läufe und die Annahme der Meldungen, ein kaputter Worker hielte den ganzen Betrieb an.

Rot steht in der Statusanzeige (`LAUF_ARTEN`). Urteile: `tools/newsletter-ausliefern.mjs`, Test daneben.

**Grenzen:** `shared/` ändert sich auch ohne Wirkung auf den Worker, dann geht derselbe Code noch einmal hinaus; das schadet nicht. Eine neue Durable-Object-Migration in `wrangler.toml` lässt sich nicht zurücknehmen: Dann bleibt der Lauf rot, und es hilft nur ein neuer Commit.
