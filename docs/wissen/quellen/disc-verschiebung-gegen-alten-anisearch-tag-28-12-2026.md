## Disc: Verschiebung gegen alten aniSearch-Tag (28.12.2026, N180)

- **Befund:** „Das neuere belegte Datum gewinnt“ maß das Alter von aniSearch am letzten Lesen (`fetchedAt`). Jedes erneute Lesen machte einen unveränderten Tag jünger als eine Verschiebungsmeldung. Zwei Fälle: Virgin Road Vol. 2 (aniSearch seit 25.11. „15.01.“, Anime2You 19.12. „17.12. → 08.01.“), Takamine Vol. 2 (seit 06.12. „19.03.“, Anime2You 19.12. „15.01. → 19.02.“).
- **Regel:** Nennt aniSearch seinen Tag schon länger (Erstsichtung in `data/quellen-historie.json`), als eine Verschiebung dieser Disc alt ist, gilt die Verschiebung. Nennt die Seite einen anderen Tag als bisher, beginnt die Erstsichtung neu (`quellenZusammenfuehren`), sonst kippte der Termin im Folgelauf zurück.
- **Schätzung:** Nennt eine „Disc-Neuheiten“-Monatsübersicht denselben Tag, fällt „geschätzt“ weg (`lib/disc-schaetzung-bestaetigt.ts`).
- **Offen:** Bocchi the Rock! Vol. 2 steht auf 05.02. (aniSearch seit 06.12.), die Januar-Übersicht (Stand 22.12.) nennt 15.01. wie die Meldung vom 17.11.; nicht entscheidbar.
