## Zug-Abfahrt: Der Bestandsbau senkt während der Kette eine Grenze (26.12.2026)

**Anlass:** Fahrt-Kette 51881226754 grün, Abfahrt 51886069413 ohne Fahrt: „fremde Commits auf main: 12c607a42 (Pfad tools/umfang-grenzen.json)“. Der Bestandsbau schreibt gesunkene Grenzen nur in der Stunde 02 UTC fest (`grenzen_festschreiben` in `tools/commit-data.sh`), also während der Kette der Fahrt von 02:00.

**Was er außerhalb von `data/` und `public/` schreibt:** `daniel-zum-abarbeiten/` und `extension/offene-*` (für die Abfahrt schon Bot-Pfade) und neun Grenzdateien unter `tools/`. Nur die neun galten als fremd. Commits seit dem 24.11.2026 auf main: `umfang` 19, `design-klassen` 10, `shared-ungetestet` 5, `uhr-in-tests` 2, `kalender-plausibilitaet` 2; dazu `stumme-pfade`, `detektiv-ungetestet`, `erstausgabe-abruf` und `heute-utc`.

**Regel** (`tools/zug-ratschen.mjs`, aufgerufen von `holeBotStand` in `tools/zug-abfahrt.mjs`): Abfahrt nur, wenn
1. der Commit die Form des Bestandsbaus hat (Verfasser und Einreicher samt Adresse, Betreff, ein Elternteil) und sonst nur Bot-Pfade ändert,
2. jede Zahl gleich bleibt oder sinkt,
3. der zusammengeführte Stand die neue Grenze einhält. Je geänderter Datei läuft genau ihr Wächter, mit dem Code von main und in der Kapsel (unten).

Sonst keine Abfahrt, das Fahrt-Log nennt Datei und Zahlen. Auch dann nicht, wenn der Zug den Wächter, einen seiner Importe oder `package-lock.json` ändert: Nach der Abfahrt gälte eine andere Messung. Am ehesten trifft das `kalender-plausibilitaet` (rund 150 Importe).

**Kapsel (27.12.2026).** Anfangs liefen `npm ci` und die Wächter im Benutzer des Jobs, nur ohne Token in der eigenen Umgebung. Ein Paket aus `node_modules` konnte trotzdem das App-Token lesen (`.git/config`, dort legt es `actions/checkout` ab), das Workflow-Token (`/proc/<eltern>/environ`), und in den Klon schreiben. Jetzt läuft beides in der Kapsel des Nacht-Mergers ([Bedrohungsmodell](nacht-merger-pr-code-nur-in-der-kapsel-23-12-2026.md)). Der Stand liegt dafür in einem eigenen Repo ohne die Konfiguration des Klons; Daten und Doku nur, wenn ein Wächter sie liest (`daten` in `RATSCHEN`). Test: `tools/zug-ratschen-trennung.test.mjs`. Ein Paket kann weiterhin das Ergebnis seines Wächters fälschen, dann führe der Zug über eine gerissene Grenze.

**Steht die Kapsel nicht:** keine Abfahrt, im Log „keine Trennung vom Merger (…)“, kein Halt. Die nächste Fahrt holt die gesenkte Grenze mit main in den Schnappschuss, ihre Kette prüft sie, nachgerechnet wird nichts.

**Neue Grenzdatei im Bestandsbau:** Zeile in `RATSCHEN` und Fall in `tools/zug-ratschen-alle.test.mjs`; ohne die Zeile ist `tools/zug-ratschen.test.mjs` rot.

**Dauer:** am echten Fall 25 s für die Abfahrt samt Nachrechnen, je Wächter 9 bis 50 s, die Kapsel kostet rund 3 s mehr; ohne geänderte Grenzdatei ein `git diff` mehr.
