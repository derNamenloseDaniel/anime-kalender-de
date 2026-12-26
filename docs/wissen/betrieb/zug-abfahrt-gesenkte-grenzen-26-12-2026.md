## Zug-Abfahrt: Der Bestandsbau senkt während der Kette eine Grenze (26.12.2026)

**Anlass:** Fahrt-Kette 51881226754 grün, Abfahrt 51886069413 ohne Fahrt: „fremde Commits auf main: 12c607a42 (Pfad tools/umfang-grenzen.json)“. Der Bestandsbau schreibt gesunkene Grenzen nur in der Stunde 02 UTC fest (`grenzen_festschreiben` in `tools/commit-data.sh`), also während der Kette der Fahrt von 02:00.

**Was er außerhalb von `data/` und `public/` schreibt:** `daniel-zum-abarbeiten/` und `extension/offene-*` (für die Abfahrt schon Bot-Pfade) und neun Grenzdateien unter `tools/`. Nur die neun galten als fremd. Commits seit dem 24.11.2026 auf main: `umfang` 19, `design-klassen` 10, `shared-ungetestet` 5, `uhr-in-tests` 2, `kalender-plausibilitaet` 2; dazu `stumme-pfade`, `detektiv-ungetestet`, `erstausgabe-abruf` und `heute-utc`.

**Regel** (`tools/zug-ratschen.mjs`, aufgerufen von `holeBotStand` in `tools/zug-abfahrt.mjs`): Abfahrt nur, wenn
1. der Commit die Form des Bestandsbaus hat (Verfasser und Einreicher samt Adresse, Betreff, ein Elternteil) und sonst nur Bot-Pfade ändert,
2. jede Zahl gleich bleibt oder sinkt,
3. der zusammengeführte Stand die neue Grenze einhält. Je geänderter Datei läuft genau ihr Wächter, mit dem Code von main in einem Wegwerf-Ordner (`git archive`, `npm ci --ignore-scripts`) und ohne Token.

Sonst keine Abfahrt, das Fahrt-Log nennt Datei und Zahlen. Auch dann nicht, wenn der Zug den Wächter, einen seiner Importe oder `package-lock.json` ändert: Nach der Abfahrt gälte eine andere Messung. Am ehesten trifft das `kalender-plausibilitaet` (rund 150 Importe).

**Neue Grenzdatei im Bestandsbau:** Zeile in `RATSCHEN` und Fall in `tools/zug-ratschen-alle.test.mjs`; ohne die Zeile ist `tools/zug-ratschen.test.mjs` rot.

**Dauer:** am echten Fall 25 s für die Abfahrt samt Nachrechnen, je Wächter 9 bis 50 s; ohne geänderte Grenzdatei ein `git diff` mehr.
