# Vor dem ersten Push, je nach Berührung (1)

Detail zu `.claude/agents/bauer.md`, Phase 3. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

**Vor dem ersten Push, je nach Berührung** (Exit-Code lesen, nicht Zeichen):

| Berührt | Lokal fahren |
|---|---|
| jede Datei | Tests aller Importeure (`grep -rln "<modul>" pipeline tools`), Nachbartests (`grep -l <Name> pipeline/check-*.ts tools/*.test.*`, gleiches Präfix `check-<thema>-*`), `npx eslint` je Datei (`tools/`, `pipeline/`: `-c eslint.mjs-skripte.config.js`; Erweiterung `-c extension/eslint.config.mjs`) (K14), `npx tsx pipeline/check-leerzeichen-gleich.ts` ohne eingerichteten Hook |
| Quelltext geändert (auch eine einzelne Zeile), umgeschrieben, verschoben | Anker, deren Suchtext sich geändert hat, in `tools/mutationen/*.json` im selben Commit (Lehre 226; nur verschobene Zeilen brauchen nichts), `pipeline/check-logic.ts` und `pipeline/check-*` nach wörtlichen Stücken der entfernten Zeilen greppen, `grep -rn "<Zeile>" tools/mutationen/`, `node tools/mutationsanker-alle.test.mjs` (seit 23.11.2026 sperrt `.claude/hooks/anker-wache.js` jeden `git push` bei totem Anker des Diffs, Lehre 227; die Vorprüfung von `pr-einreichen.sh` prüft seit 16.12.2026, ob ein Mutant eine andere Stelle trifft als auf der Basis (Handlauf `node tools/mutationsanker-zeilen.test.mjs`, nicht `node tools/mutationsanker-zeilen.mjs`, das ist nur eine Bibliothek); Handlauf `node tools/mutationsanker.mjs --diff`; K53: `grep -c` je Anker, 0 = „Anker nicht gefunden“); berührt `pipeline/lib/maengel-regeln.ts` oder eine Datei, die `check-logic` per Text liest: zusätzlich `node tools/quelltext-lesungen.mjs` und `node tools/quelltext-lesungen.test.mjs`; Mutanten per Textanker (`suche`, bei Mehrfachtreffer `nr`), nie nur per `zeile` (Anlass 4694, 4701) |
| Regel im Bau plus Wächter am Ende | Test am echten Bauschritt mit dessen Datenstand (Felder wie `quellen` entstehen erst später; Vorbild `pipeline/check-disc-anisearch-bau.ts`, Lehre 224) |

Weiter mit den Zeilen Zahl an Chip, Nutzertext, Worker, `web/src` und Antwort-Kasten: `.claude/baum/pruefen/testen/beruehrt-1b.md`.
