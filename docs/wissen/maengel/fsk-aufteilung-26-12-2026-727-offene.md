## `fsk`, 26.12.2026 (N112): Aufteilung der 727 offenen, was im Repo liegt

Stand `origin/zug` 952aa4318a, `public/data/titles.json` vor der Änderung; jeder Titel einmal. `data/maengel.json` auf main nannte am selben Tag 737 (anderer Baustand).

| Gruppe | Zahl | Beispiele |
|---|---|---|
| übernommen: ADN-Serienseite (TV/ONA) | 2 | 116589, 131586 |
| JustWatch/TMDB-Wert gehört einem anderen Werk | 5 | 2397, 8460, 11077 |
| ADN 12/16/18, nur Folgen-Link | 10 | 191, 192, 963 |
| Crunchyroll eigene Einstufung 12/16/18 | 28 | 2361, 7580, 108972 |
| Anbieterwert ohne FSK-Stufe (ADN 10+, CR 14/PG) | 58 | 13055, 16694, 20021 |
| JustWatch ohne Treffer | 531 | 7, 44, 46 |
| JustWatch-Treffer ohne Alter | 93 | 310, 537, 539 |
| JustWatch-Abruf stand noch aus | 0 | |

- **Netflix, Prime, Disc-Händler:** keine FSK-Angabe zu einem offenen Titel im Repo (`data/*-raw` durchsucht; die eine Amazon-Antwort mit DE-FSK-Marke trifft keinen offenen Titel; `disc-ausgaben.json` hat kein FSK-Feld). Kein erneutes Suchen nötig, solange kein neuer Abruf ein Altersfeld bringt.
- **Nicht übernommen, weil unzuverlässig** (Gegenprobe gegen Titel mit FSK ohne `fskQuelle`, je Weg gezählt): Crunchyroll `cr-tv` (US-artig: PG, 14; je Serie über Staffeln) 12 → 12 von 15 richtig, 16 → 30 von 34. ADN 16+ → 26 von 27, ADN 12+ → 15 von 23. Folgen-Links erben die Serienangabe nicht.
- **Offen:** Die Termin-Regel (`fskQuelle: 'termin'`) nimmt ADN 12+ weiter.
- **Umrechner:** `parseFsk` (`pipeline/lib/tmdb.ts`) gilt für TMDB und ADN; ohne Ziffer („NR“, leer) keine Stufe (vorher „FSK 0“, Wächter `pipeline/check-fsk-stufe.ts`). Schon gespeicherte `fsk: 0` in `data/tmdb-titles.json` (59 am 26.12.) lassen sich ohne neuen Abruf nicht nachprüfen.
