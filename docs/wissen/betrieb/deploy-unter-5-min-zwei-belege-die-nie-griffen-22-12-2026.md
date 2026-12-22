## Deploy: zwei Belege, die nie griffen, und ein Test als Bremse (22.12.2026)

**Was „live“ heißt.** Die Domain liefert der Cloudflare-Worker aus (Kopfzeile `server: cloudflare`, 22.12.2026). Live ist ein Stand also, sobald der Schritt „Worker ausliefern“ in `deploy_hart` fertig ist. Die Laufdauer in der Actions-Liste ist länger: `abschluss` (Aufräumen, Kachelmessung) läuft danach noch etwa 3,5 min.

**Messung** (die zwölf letzten grünen Läufe vom 22.12., Jobs-API): Start bis live im Median **6,0 min**, ganzer Lauf 10,3 min.

| Posten (längster Teil je Lauf) | Median |
|---|---|
| Runner-Schlange bis zum letzten Prüfjob | 20 s (zwei Läufe: 16 und 28 min) |
| `pruefen` (`check:workflows`) | 260 s |
| `zusicherungen` (`check:logic`) | 217 s |
| `build` | 149 s |
| Lücke bis `deploy_hart` | 10 s |
| `deploy_hart` bis live | 58 s |

**Ursache 1: der Logik-Beleg fiel in jedem Bestandsbau weg.** Der Bau prüfte `check:logic` grün, meldete dann aber „Logik-Beleg entfällt, der Commit nähme nicht mit: … 07-plutotv.md“ (sechs von sechs gelesenen Läufen). `pipeline/report-dub-checks.ts` schreibt je Anbieter eine Liste, die Liste für Pluto TV stand in keiner Commit-Liste. Jetzt nimmt `tools/quellen-liste.sh` jede vorhandene Anbieterliste mit; `tools/quellen-liste-anbieter.test.mjs` hält das für jeden Anbieter aus `PLATFORMS`.

**Ursache 2: ungelesene Bot-Dateien entwerteten den Workflows-Beleg.** Fast jeder Bestandsbau bewegt `termine-verpasst.json`, `anime2you-extraktion.json`, `maengel.json` oder ähnliche. Kein Test von `check:workflows` öffnet sie (`strace -f` über alle Tests und die Wachen). 22 solche Dateien und Ordner stehen jetzt zusätzlich in `OHNE_LESER_WORKFLOWS` (`tools/sperre-umgebung.mjs`).

**Der Nachweis läuft mit:** `tests-alle` reicht die Liste als `SPERRE_ZUSATZ` an `tools/bestand-sperre.cjs`. Liest ein Test eine der Dateien, ist er rot, schon in der PR-Kette. Grenze: Die Sperre sieht nur Node, keine Unterprozesse wie `git grep`.

**Ursache 3: ein Test hielt Teil 1 auf.** `uhr-in-tests.test.mjs` startete je Fall Node samt TypeScript neu (140 bis 236 s in der CI). Jetzt ruft er `main()` im selben Prozess auf, das Werkzeug parst jede Quelle nur einmal.

**Regeln**
- Die Warnung „Logik-Beleg entfällt“ im Bau-Log heißt: Jeder folgende Daten-Deploy prüft doppelt. Der genannte Pfad gehört in `QUELLEN`.
- `strace` direkt nach einem Checkout zeigt falsche Leser: Git hasht frisch geschriebene Dateien neu. Messung wiederholen oder den öffnenden Prozess mitschreiben (`execve`, `clone`).
- Ein Test mit vielen Fällen ruft `main()` im Prozess auf; zwei, drei Fälle prüfen die echte Kommandozeile.

**Offen**
- Wirkung nach dem Merge messen (Start bis Ende „Worker ausliefern“, zwölf Läufe). Nachgerechnet an denselben zwölf Läufen: Median 6,0 → 3,9 min; das ist gerechnet, nicht gemessen.
- `check:extension` (73 bis 85 s) läuft in `pruefen (3)` hinter den Tests; bei berührten Erweiterungspfaden bleibt der Lauf wohl über 5 min.
- Gegen die Runner-Schlange hilft keine dieser Änderungen.
