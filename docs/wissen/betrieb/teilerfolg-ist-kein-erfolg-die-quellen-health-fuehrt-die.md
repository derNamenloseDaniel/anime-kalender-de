## Teilerfolg ist kein Erfolg: die Quellen-Health führt die Sperre (09.11.2026)

Wer `seiten > 0` als Erfolg wertet, verschluckt einen Teilausfall (PR 3299, A2). Eine Sperre oder ein Teilausfall gehört trotzdem in die Health (`data/source-health.json`), sonst zeigt der Zeitstempel „frisch“, obwohl Seiten fehlen.
