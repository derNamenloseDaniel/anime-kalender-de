## Wiedervorlage kommt trotz Meldung zurück (24.12.2026)

Descendants stand viermal wieder auf der Disney+-Liste, obwohl jede Meldung ankam. Drei Ursachen, alle „Datum falsch verglichen“:

1. **Abrufdatum statt Beginn der Aussage.** JustWatch wird etwa alle vier Wochen gefragt und antwortet dasselbe. Verglichen wurde unser Beleg mit `geprueftAm`, also war jeder Abruf „neuer“. Jetzt zählt `deutschSeit` je Anbieter (`pipeline/lib/jw-deutsch-seit.ts`): Wiederholung behält den Tag, eine neue deutsche Staffel bekommt einen neuen. Die alten Tage stammen aus der Git-Geschichte (`data/jw-deutsch-seit.yaml`).
2. **Gleiche Meldung ohne neues Datum.** `neueBelegBloecke()` verwirft eine Meldung, die bis auf das Datum gleich ist. `pipeline/lib/beleg-datum-vorruecken.ts` rückte das Datum nur für `erneut-melden.yaml` und den Tonspur-Verdacht vor, nicht für Fälle, die `tools/verdacht.mjs` selbst ableitet (JustWatch, laufende Synchro).
3. **Kanal-Titel.** Dort setzt „kein Deutsch“ nur `nachgemessenAm` (DRAMAtical Murder). `tools/verdacht.mjs` las nur `checkedAt`; jetzt `gemessenAm()`.

**Regel:** Wer einen neuen Grund für die Prüfliste baut, schreibt dazu den Kreislauftest in `tools/wiedervorlage-schliesst.test.mjs`: Die gleiche Meldung noch einmal muss den Eintrag schließen.

**Täglich:** `tools/briefkasten-wache.mjs` meldet jeden Titel, der seit seinem Antworttag (`antwortAb` in den Listen der Erweiterung) gemeldet ist und nach 24 Stunden trotzdem noch dort steht. Lücke: Prime-Seiten, deren Meldung unter einer anderen Adresse liegt.
