## Wie die Newsletter-Mail aussieht: `tools/newsletter-probe.ts` (28.09.2026)

Rendert die **echte** `digestMail()` aus `worker/src/templates.ts` mit erfundenen Terminen und legt
ein Bild nach `docs/newsletter-probe.png`. Gedacht für Änderungen an Reihenfolge, Rubriken und
Abzeichen der Mail — ein Nachbau würde den Nachbau prüfen.

```bash
node node_modules/tsx/dist/cli.mjs tools/newsletter-probe.ts
```
