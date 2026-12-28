## Disc: Verschiebung gegen alten aniSearch-Tag (28.12.2026, N180)

- **Befund:** „Das neuere belegte Datum gewinnt“ maß das Alter von aniSearch am letzten Lesen (`fetchedAt`). Jedes erneute Lesen machte einen unveränderten Tag jünger als eine Verschiebungsmeldung. Zwei Fälle: Virgin Road Vol. 2 (aniSearch seit 25.11. „15.01.“, Anime2You 19.12. „17.12. → 08.01.“), Takamine Vol. 2 (seit 06.12. „19.03.“, Anime2You 19.12. „15.01. → 19.02.“).
- **Regel:** Nennt aniSearch seinen Tag schon länger (Erstsichtung in `data/quellen-historie.json`), als eine Verschiebung dieser Disc alt ist, gilt die Verschiebung. Nennt die Seite einen anderen Tag als bisher, beginnt die Erstsichtung neu (`quellenZusammenfuehren`), sonst kippte der Termin im Folgelauf zurück.
- **Schätzung:** Nennt eine „Disc-Neuheiten“-Monatsübersicht denselben Tag, fällt „geschätzt“ weg (`lib/disc-schaetzung-bestaetigt.ts`).
- **Offen:** Bocchi the Rock! Vol. 2 steht auf 05.02. (aniSearch seit 06.12.), die Januar-Übersicht (Stand 22.12.) nennt 15.01. wie die Meldung vom 17.11.; nicht entscheidbar.

**Auch bei neuen Einträgen (N194, 28.12.2026).** Die Erstsichtung stand nur in den Belegen vorhandener Termine; der neue Handeintrag Takamine Vol. 3 zeigte deshalb den 14.05. statt des 19.03. Jetzt merkt sich `data/anisearch-artikel.json` je Artikel `tag` und `tagSeit` (`pipeline/lib/anisearch-tag-seit.ts`), solange der Tag bevorsteht oder höchstens 30 Tage vorbei ist. `pipeline/fetch-anisearch-artikel.ts` schreibt es in jedem Lauf aus `data/disc-ausgaben.json` fort, ohne Abruf. Es zählt die frühere von beiden Sichtungen. Ist unbekannt, seit wann, fehlt `tagSeit`, und es gilt wie vorher aniSearch.

Der Anfangsbestand (150 Artikel) stammt aus den 62 committeten Ständen von `data/disc-ausgaben.json` seit dem 29.08.2026; der am 27.12. zurückgenommene Stand zählt nicht. Im Bau selbst sind diese Stände nicht lesbar, und die Datei ist eine einzige Zeile von 2,6 MB, deshalb steht das Feld beim Artikel.
