## Meldungen ohne Übernahme tragen einen Grund (24.12.2026, Issue 8065)

Wege ohne `uebernommen`: nicht zuordenbar (Adresse, Staffel, Folgenzahl, fremde Seite; Arbeitsliste `11-meldungen-ohne-zuordnung.md`), Netflix-Fehltakt und Altzeilen unter einer Titelzeile (`url IN titel_zeile`: kein Leser holt sie, die rohe Kopie zählt sie als offen).

`data/meldungen-liegen.json` (noch nicht angelegt, der erste Bestandslauf schreibt sie): je offener Meldung der Grund. Verworfen und abgehakt wird nur „nicht verfügbar“ zu einer Adresse, die nirgends steht (`pipeline/lib/meldungen-liegen.ts`). `tools/briefkasten-wache.mjs` wird rot bei Meldungen ab 7 Tagen ohne Grund.
