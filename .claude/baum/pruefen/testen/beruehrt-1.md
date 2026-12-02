# Vor dem ersten Push, je nach Berührung (1)

Detail zu `.claude/agents/bauer.md`, Phase 3. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

**Vor dem ersten Push, je nach Berührung** (Exit-Code lesen, nicht Zeichen):

| Berührt | Lokal fahren |
|---|---|
| jede Datei | Tests aller Importeure (`grep -rln "<modul>" pipeline tools`), Nachbartests (`grep -l <Name> pipeline/check-*.ts tools/*.test.*`, gleiches Präfix `check-<thema>-*`), `npx eslint` je Datei (`tools/`, `pipeline/`: `-c eslint.mjs-skripte.config.js`; Erweiterung `-c extension/eslint.config.mjs`) (K14), `npx tsx pipeline/check-leerzeichen-gleich.ts` ohne eingerichteten Hook |
| Quelltext geändert (auch eine einzelne Zeile), umgeschrieben, verschoben | Angepasste Anker in `tools/mutationen/*.json` im selben Commit (Lehre 226), `pipeline/check-logic.ts` und `pipeline/check-*` nach wörtlichen Stücken der entfernten Zeilen greppen, `grep -rn "<Zeile>" tools/mutationen/`, `node tools/mutationsanker-alle.test.mjs` (seit 23.11.2026 sperrt `.claude/hooks/anker-wache.js` jeden `git push` bei totem Anker des Diffs, Lehre 227; Handlauf `node tools/mutationsanker.mjs --diff`; K53: `grep -c` je Anker, 0 = „Anker nicht gefunden“); berührt `pipeline/lib/maengel-regeln.ts` oder eine Datei, die `check-logic` per Text liest: zusätzlich `node tools/quelltext-lesungen.mjs` und `node tools/quelltext-lesungen.test.mjs`; Mutanten per Textanker (`suche`, bei Mehrfachtreffer `nr`), nie nur per `zeile` (Anlass 4694, 4701) |
| Regel im Bau plus Wächter am Ende | Test am echten Bauschritt mit dessen Datenstand (Felder wie `quellen` entstehen erst später; Vorbild `pipeline/check-disc-anisearch-bau.ts`, Lehre 224) |
| Zahl an Chip, Knopf oder Filter | Wächter, der die Zahl gegen den echten Filter auf dem echten Datensatz nachrechnet (Zahl = Kartenzahl nach Klick), nicht gegen eine zweite Zählfunktion (Lehre 225) |
| Nutzertext | `git grep` nach altem Wortlaut in `pipeline/check-*` und Tests; Bedienelement entfällt/wandert: `grep -rn "<Name>" data/patchnotes docs web/src` |
| Worker-Datei, `*wecker*`-Test | zusätzlich `npx tsc --noEmit -p tools/tsconfig.worker.json`; Tests mit Worker-Import liegen als `tools/worker-*.test.ts` in `check:worker` (K40) |
| `web/src` | `npx vite build`, dann `node tools/start-budget.mjs` gegen aktuellen main, beide Zahlen (Basis und PR, KB gzip) in die PR-Beschreibung (Lehre 245); neuer `href`: `npx tsx pipeline/check-beleg-href.ts` (sonst Eintrag in `ERLAUBT`); Klassen: `node tools/design-immer-dunkel.test.mjs`, `node tools/design-klassen.mjs` |
| `web/src/components/detail/` (Antwort-Kasten) | Lehre 274, 24.11.2026: Hülle um den Kasten setzt `data-kasten` an den direkten Elternteil der `<section>` (`tools/panel-bild.mjs:223`, `tools/panel-stichprobe.mjs:52`, `tools/panel-messen-browser.mjs:129`, `tools/kino-kasten-bild.mjs:84` suchen `[data-kasten] > section`); lokal `npm run check:panel` |
