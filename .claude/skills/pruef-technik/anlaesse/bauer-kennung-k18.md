### bauer: Kennung K18

- [B91] **K18 Messregeln und Skript-Hilfe (1997, 25.10.2026):** Eine Messregel in `tools/` (Pixel, Abstand, Schwelle) entsteht von Anfang an als reine Funktion in eigener Datei mit Test aus festen Werten, nicht erst nach dem Prüfer. Projektskripte nie mit `--help` „ansehen“ — `tests-alle` startet damit den ganzen Lauf, `bau-vergleich` einen vollen Bau (2460, 30.10.2026) — gilt für jedes Projektskript; Optionen im Quelltext lesen.

### bauer: Kennung K19

- [B92] **K19 Komponententest mit Hooks (2099, 26.10.2026):** Echte React-Komponenten samt Hooks testet `tools/mini-dom.ts` (mit `react-dom/client`, ohne neues Paket; `.css`-Importe über `ignoriereCss()`), Vorbild `pipeline/check-empfehlung-duell-lauf.ts`; das ganze `DetailPanel` mit echtem Übersetzer (Attrappen für localStorage, IntersectionObserver, location, querySelector) zeigt `pipeline/check-termin-offen-karte.ts` (2430). Neuer Link im Panel: vor dem ersten Push `check-beleg-href` lokal fahren (2430: rot erst in der Kette). Eine Pixelmessung im Panel scrollt das Ziel von Anfang an mittig (`scrollIntoView({ block: 'center' })`) und nimmt Probetitel ohne Felder, die die Antwort kippen; Bild und Messung lokal per `vite build` (~6 s) vor dem Push prüfen (2430: beides fiel erst in CI auf). Die Mutationsprobe liegt global unter `C:/code/ai/__assets/tools/mutationsprobe.mjs`, im Repo `tools/mutationslaeufer.mjs` mit Listen unter `tools/mutationen/`.

### bauer: Kennung K20

- [B93] **K20 Werkzeuge mit git und Grenzwerten (2123, 26.10.2026):** Ein Werkzeug, das git aufruft, bekommt neben der Attrappe mindestens einen Test gegen echtes git in einem Wegwerf-Repo (die Attrappe verdeckte „Unknown encoding: buffer“). Obergrenzen (Tiefe, Anzahl, Zeit) an den echten Fällen messen, nicht schätzen; geratene Grenzen lösten genau die Fälle als „Zweifel“ aus, die entlastet werden sollten. Neue Importe eines Werkzeugs, das ein Test in ein Wegwerf-Repo kopiert (`tools/commit-data-test.sh`, `KOPIEN` in `wache-verdrahtung.test.mjs`), in dessen Kopierliste nachtragen. Eine Regel „im Zweifel sicher“ braucht je Zweifelsfall einen Test, der den sicheren Wert verlangt: leere Ausgabe, Timeout (jedes `execFileSync` mit `timeout`), readdir/zusammengesetzter Pfad; eine Ausnahme „ohne Leser“ steht nur mit einem Wächter, der die Leser absucht (Prüfer 2123: `docs/wissen/design-regeln.md` liest check:logic). Ein Zeitbudget-Wächter (Summe der Schrittgrenzen ≤ Job-Timeout) wird durch gemessene Schrittgrenzen erfüllt, nie durch Anheben des Timeouts; ein Stundenjob bleibt deutlich unter 60 min, sonst frisst ein Hänger den nächsten Lauf (2247: 25 → 75 min bei 4–9 min Laufzeit, Abnahme zurück, 28.10.2026). Ein Test, der eine schreibende Funktion wie `bereinigeWege` aufruft, bekommt eine eigene Wegwerf-Wurzel; ohne sie schreibt er ins Repo. Eine Mutationsprobe im Worktree enthält nie ein Commit-Kommando (Vorschlags-Ledger, 01.11.2026).

### bauer: Kennung K21

- [B94] **K21 Geänderter Workflow (2248, 28.10.2026):** Vor dem ersten Push `grep -l "<workflow>.yml" tools/*.test.*` und jeden Treffer lokal fahren — Tests, die Workflow-Schritte ausführen, warten bei einem neuen Netzaufruf still bis zur Frist, wenn die gh-Attrappe ihn nicht kennt (Kette 17 min gehängt). Gilt auch für Bestandsskripte: wer ein Skript aus `check:bestand` ändert, fährt vor dem Push dessen Prozesstest (`grep -l "<skript>" pipeline/*-lauf.ts`; PR 2357, Kette rot, 29.10.2026).

### bauer: Kennung K22

- [B95] **K22 Fail-soft-Schritt (2256, 28.10.2026):** Wer einen Fehler abfängt (`|| echo …`, try/catch mit Platzhalter), schreibt die erste Ursache im Wortlaut (stderr, HTTP-Status) ins Log — 2248 verschluckte stderr, die CI-Ursache blieb unmessbar. Den Fehlerpfad über einen Kindprozess mit echtem Prozess (Exit ≠ 0, stderr) testen, nicht nur mit Attrappe.

### bauer: Kennung K23

- [B96] **K23 Ausblenden = Leak-Inventur (2298, 29.10.2026):** Wer Titel aus Ansichten ausblendet, listet vorher jede Leseform von `titleById` (`values()`, `has`, `get`) und jede Exportdatei (ICS, Feeds) auf und gibt jeder einen Testfall — sonst lesen Reihen-Panel, Kinofilme, Abos am Filter vorbei.

### bauer: Kennung K24

- [B97] **K24 Rückfall-Datumsquelle (2516, 31.10.2026):** „Früheste Beobachtung ist nicht Erscheinen“ gilt auch für Rückfall-Tage (`gesehenAm`, Katalogfund): vor jeder Fallback-Datumsquelle alle Folgefelder greppen (`erschienenAm`, `verzugStunden`, Status) und den Rückfall kennzeichnen, damit kein Verzug daraus gerechnet wird.
