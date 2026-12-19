## Wächter prüft die Regel, nicht einen Datenstand (22.11.2026)

Ein Wächter in `check:logic` nagelt den lebenden Bestand nie auf eine Zahl oder einen Titel fest: der Anlassfall steht als Fixture mit festen Daten im Test, am echten Bestand gilt nur die Regel (hart), ein Rohfund davor höchstens als `⚠ WARNUNG` mit Zahl. Sonst färbt jede Sammler-Korrektur die Kette rot (Stargazer 120892, PR 4587, Prüfer-Befund Runde 1).
