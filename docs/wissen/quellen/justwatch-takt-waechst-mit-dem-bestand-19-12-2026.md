## JustWatch-Takt wächst mit dem Bestand (19.12.2026)

**Befund:** „Volle Daten“ fiel von 99,5 % (15.12.) auf 95,9 %: 109 offene Titel `jw-abgelaufen`. `data/justwatch-audio.json` hatte 3.977 Befunde, 639 davon ≥ 28 Tage alt (Gültigkeit `BEFUND_MAX_TAGE`). Ursache: der Wochenlauf fragte fest `--limit 1200` (Kommentar „rund 3.100 Titel in drei Wochenläufen“); bei 3.977 Titeln dauert der Umlauf 3.977 / 1.200 × 7 = **23,2 Tage** und mit Rückstand mehr als die Fälligkeit von 20 Tagen (`ABRUF_ALTER_TAGE`).

**Lösung:**
- Wochenlauf `--limit auto --budget 40`: alle fälligen Titel (älteste zuerst, die Warteschlange ist so sortiert), höchstens so viele, wie 40 Minuten bei 1,3 s je Titel hergeben (1.846; `pipeline/lib/jw-takt.ts`, `limitNachBudget`). Schrittgrenze 45 min.
- Das Budget ist bei `auto` zugleich Frist (`Welt.frist`): wird es überschritten (Abruf langsamer als 1,3 s), hört die Schleife auf und der Stand wird geschrieben, statt dass die Schrittgrenze (45 min) ihn verwirft. Der Rest bleibt fällig. Belegt in `check-jw-main-naht` (falsche Uhr) und vier Mutanten in `tools/mutationen/jw-main-naht.json`.
- Tägliche Nachlese `npm run data:justwatch-nachlese` (seit 26.12.2026 `--limit auto --budget 8`: nur Fällige, höchstens 369 ≈ 8 min, holt so einen ausgefallenen Wochenlauf in sechs Tagen nach) im Tageslauf `sammeln`, montags nicht (Wochenlauf). Gleiche Gruppe `justwatch-datei`, gleiche Pause von einer Sekunde, keine Parallelisierung.
- Umlauf danach: 3.977 / (1.846 + 6 × 150) × 7 = **10,1 Tage** (vorher 23,2); trägt noch einen Bestand von rund 7.800 Titeln bis 20 Tage. Die 639 überfälligen sind die ältesten und kommen im ersten Wochenlauf dran.

**Wächter:** `pipeline/check-jw-takt.ts` (in `check:logic`) rechnet den Umlauf aus dem echten Bestand, dem Wochenaufruf in `refresh-weekly.yml` und der Nachlese in `package.json`, auch bei 1,25-fachem Bestand; gegen den alten Stand (1.200, keine Nachlese) rot mit 23,2 und 29,0 Tagen (Fixtures im Wächter, dazu ein Lauf gegen die echten Workflows). Die Nachlese zählt nur, wenn `refresh-data.yml` sie aufruft.

**Offen:** Die 1,3 s je Titel stammen aus den Läufen 12.–26.10.2026; die Logs vom 19.12. waren hier nicht lesbar. Der erste Wochenlauf nach dem Merge (Montag) misst es neu; die Frist schützt vor Datenverlust, liegt er aber regelmäßig über 40 min, `WOCHEN_BUDGET_MINUTEN` und `--zeit` nachziehen.
