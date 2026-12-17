# Vor dem ersten Push, je nach Berührung (2)

Detail zu `.claude/agents/bauer.md`, Phase 3. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

**Vor dem ersten Push, je nach Berührung** (Exit-Code lesen, nicht Zeichen):

| Berührt | Lokal fahren |
|---|---|
| `.github/workflows/` | `node tools/check-workflows.mjs`, `node tools/apt-fremdquelle.test.mjs`; geänderter `on:`-Block (z. B. nur noch `workflow_dispatch`): `node tools/zugangs-waechter.mjs --register-pruefen` (ohne Schalter prüft er den Weckplan nicht; PR 4495); neuer Workflow: `node tools/zugangs-waechter.mjs`, Namen eines vorhandenen greppen und jede Fundstelle mitziehen (`data/zugangs-register.json`, `LAUF_ARTEN` in `worker/src/lauf-sql.ts` samt Worker-Deploy, `tools/app-token-sperre`, `OHNE_WECKPLAN`), Laufstatus-App im Bericht nennen (K17); geänderter: `grep -l "<workflow>.yml" tools/*.test.*` und fahren (K21) |
| neues/geändertes `pipeline/check-*.ts`, `tools/*.mjs`, Test mit `data/…`-Literal | `node tools/check-workflows.mjs` (liest Literale als Schreibziel; in Tests Teilzeichenkette ohne `data/`; schreibt eine Kulisse eine Handdatei: `HANDGEPFLEGT`); `tools/*.mjs` mit `data/cache/`: auch `check-cache-abhaengigkeit` |
| neues `tools/*.mjs`/`*.test.mjs` | `node --test tools/kopierlisten-importgraph.test.mjs tools/workflows-beleg.test.mjs`; `node tools/pr-nachrechnen-bot-pfade.test.mjs` (keine Bot-Dateinamen in Tests; Kulisse mit Bot-Datei → `tools/pr-nachrechnen-bot-pfade-bekannt.mjs`); neues Werkzeug braucht einen Test, der seinen Namen nennt |
| neues `tools/*.mjs` ohne Aufruf aus `package.json`, Workflow oder Liste | `node tools/skript-aufrufer-wache.mjs` (17.12.2026: Handwerkzeug ohne Zeile in `tools/skript-aufrufer-ausnahmen.txt` machte drei Kettenjobs rot) |
| neuer Leser einer `data/`-Datei (auch Kulisse) | nach der letzten neuen Testdatei `npx tsx pipeline/check-sammler-lesezugriffe.ts` (Ausgabe lesen, Exit 0 auch bei ✖) und `tools/sammler-lesezugriffe.jsonl` nachtragen; Bot-Liste (`tools/neuversuch-art.mjs`): `node tools/neuversuch-art-leser.test.mjs`; Datei mit Dateinamen als Text: `check-prime-zugeordnet-leser` |
| neuer `catch`, `|| true`/`|| echo` | `node tools/stumme-pfade.mjs` |
| Test mit `spawnSync`/`execFileSync` | nach dem Commit `tools/pr-vorpruefung.mjs` (fährt `tools/test-kind-frist.mjs`) |
| Test mit Browser (`launch`, `newPage`) | `node tools/test-netz-wache.mjs` (Ausnahmen nur in `tools/test-netz-ausnahmen.json`) |
| Test neu/geändert | `node tools/uhr-in-tests.mjs` (darf nur sinken); jede Prüfung aus `check-logic-liste.txt` lokal mit der Sperre der Kette: `NODE_OPTIONS="--require ./tools/bestand-sperre.cjs" npx tsx <test>` (ohne sie fiel ein `public/data`-Leser erst in der CI auf, PR 5018, 25.11.2026); neuer Eintrag in `check-bestand-liste.txt`: Titel per `melde()`/`meldeVerletzte()` melden und `node tools/bestand-marken.test.mjs` fahren (PR 5018 fiel daran ein zweites Mal) |
| `tools/mutationen/` oder Anker | `node tools/mutationsanker-ohne-tests.test.mjs` |
| neuer `*-bestand.ts` | `node tools/bestand-verstoss-zeile.test.mjs`, `node tools/bestand-marken.test.mjs` |

Weiter: `.claude/baum/pruefen/testen/beruehrt-2b.md`.
