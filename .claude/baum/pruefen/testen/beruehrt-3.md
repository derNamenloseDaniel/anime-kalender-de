# Vor dem ersten Push, je nach Berührung (3)

Detail zu `.claude/agents/bauer.md`, Phase 3. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

**Vor dem ersten Push, je nach Berührung** (Exit-Code lesen, nicht Zeichen):

| Berührt | Lokal fahren |
|---|---|
| `extension/` (zählt bei `umfang-pruefen`) | `node tools/extension-tests.mjs`, Einzeldatei `node --require extension/test-kontext.cjs <datei>`; Merge berührt sie: `node tools/extension-laden-pruefen.cjs` |
| Skript aus `check:bestand` | dessen Prozesstest (`grep -l "<skript>" pipeline/*-lauf.ts`); Synchro-Zuordnung: `pipeline/check-saison-deutsch-bestand.ts` (K4) |
| neue `pipeline/lib/`-Datei liest `.time` | `npx tsx pipeline/check-zeit-ausgabe.ts` |
| Seitenbau (`build-share-pages.ts`, `pipeline/lib/*-seite.ts`) liest neue `data/`-Datei | Eintrag in `BAU_EINGABEN` (`tools/bau-eingaben.mjs`) samt Schnappschuss, `node --test tools/bau-eingaben.test.mjs` (PR 4563) |
| neue Ausgabedatei unter `data/` | Eintrag in `ERZEUGTE_DATEIEN`/`ERZEUGT_AUSNAHMEN` (`tools/pr-nachrechnen-bot-erzeugt.mjs`), `node tools/pr-nachrechnen-bot-erzeugt.test.mjs` |
| Aussehen-Werkzeug unter `tools/` | Zeile in `tools/pr-aussehen-pfade.txt`, `node tools/pr-aussehen-pfade.test.mjs` |
| eigene Handlungstexte | `node tools/handlung-ueberschneidung.mjs <id>` |
| Wachphase-Werkzeug (`tools/laeufe-aufraeumen.mjs` …) | Laufzeit vorher/nachher (3 Läufe, Median; > +5 s braucht Zwischenspeicher) |
| Handbeleg entfernt/umgehängt | `node tools/erneut-melden.mjs --pruefen`, bei FEHL `--neu-erzeugen` und alles stagen |
| `--pruefen` meldet „Hinweis“ oder ein FEHL der YAML | Hinweis: nichts stagen, die Listen erzeugt der Bau; FEHL: die YAML richten |
| vor jedem Push | `node tools/diff-mutanten.mjs --liste` (Ungetestet-Zeilen auf stderr lesen) + Probe remote (K1), nach main-Merge `node tools/umfang-pruefen.mjs`, `node tools/skript-aufrufer-wache.mjs`, `node tools/merge-verlust-probe.mjs` |
| `tools/check-logic-liste.txt` | Regel der CI (`tools/liste-pruefen.mjs`: nur Dubletten, Reihenfolge egal), soll `[]` ausgeben: `node --input-type=module -e "import {listenEintraege,listenFehler} from './tools/liste-pruefen.mjs';import {readFileSync} from 'node:fs';console.log(JSON.stringify(listenFehler(listenEintraege(readFileSync('tools/check-logic-liste.txt','utf8')),'x')))"` |
