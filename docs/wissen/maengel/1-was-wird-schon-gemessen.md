## 1. Was wird schon gemessen?

Spalte „Leser": **Abbruch** = Bau stoppt oder Titel in Quarantäne; **Warnung** = `DATEN_WARNUNG`/`::warning::`; **niemand** = nur Log oder Datei.

### A. Zahlenwerke

| Stelle | zählt | Wert heute | je Titel | Leser |
|---|---|---|---|---|
| `pipeline/check-qualitaet.ts` → `data/qualitaet-verlauf.json` (80 Tage ab 28.08.) | Titel, mit Verweis/Streaming-Weg, ohne Verweis, mit Synchro, ohne Sprachurteil, ohne deutschen Namen, Serien ohne Folgenzahl, künftige Termine; HART: dubFalse, doppelte Adressen, verwaiste Termine | 2.923 Titel; Streaming-Weg 1.932; ohne Verweis 1.208; ohne Sprachurteil 166; ohne dt. Namen 77; Serien ohne Folgenzahl 16; künftige Termine 429; HART 0/0/0 | nein | HART > 0: Abbruch; Streaming-Weg-Rückgang > 1 %: Warnung (`bestand-bauen.yml:315`); Rest: niemand |
| `pipeline/lib/pruefung.ts` (`pruefeErgebnis`) | Termin ohne Quelle, Ende vor Start, Folgenzahl über Werk, Herkunftsland, TMDB-Weg ungekennzeichnet; Warnungen: Folgen gegen AniList, Termin > 1,5 Jahre voraus | keine Zahl gespeichert | nur Log | Fehler: Abbruch; Warnungen: niemand (erreichen `DATEN_WARNUNG` nicht) |
| `bestand-pruefung.txt` | liegt nicht im Repo: `tools/commit-data.sh` schreibt dort `check:bestand` + `check:logic` hin (`:205–228`) | — | nur in Warnzeilen | Exit ≠ 0: Quarantäne (max. 3 Titel) oder rot; `⚠ WARNUNG` → `::warning::` |
| `npm run check:bestand` | 15 Skripte + 98 Prüfungen in `tools/check-bestand-liste.txt` (Details B) | s. B | teils | Abbruch/Warnung |
| `npm run data:validate` | nur kuratierte Eingaben (`data/curated/*.yaml`, Handlisten): Quelle, Plattform, Datum, FSK, Uhrzeit | — | nein | PR-Kette, nicht der Bestandsbau |

### B. `check:bestand` — 98 Prüfungen, zusammengefasst

Rund 60 brechen (Zusicherungen: Cartoon-Aufnahme, Crunchyroll-Batch/Auftakt/Katalog, Netflix-Umleitung, Handbeleg-Staffeln, TMDB-Ablauf > 180 Tage, `ja-hat-weg` …), rund 25 warnen nur (Streaming-Lücke, Disc-Verweise, Joyn, JustWatch ohne TMDB, Netflix-Kennungen, Cover). 51 von 107 Läufen liefen lokal, 56 nicht (`node_modules` fehlt). Aktive Warnungen heute:

- Streaming-Lücke: 990 Haupttitel ohne Streaming-Weg, 201 ohne jeden Weg (Stand-Datei 06.11.: 1.044/316); 194 Kennungen der Stand-Datei haben inzwischen einen Weg.
- Disc: Namenssuchen 39 gegen Grenze 33; Handlinks 13 gegen 12; Archiv-Disc ohne Verweis 20 (Grenze 20).
- Cover-Vorschau: 2 neue Kennungen (2842, 100353); Cover-Lücken 100 auf Liste, 0 Verstöße.
- JustWatch ohne TMDB-Kennung: 714 Titel, 167 nie gefragt, 91 Befund > 28 Tage alt.
- Joyn: 4 offen; TV-Termin ohne Joyn-Weg 4; 3 MAXX-Serien ohne Fenster.
- Netflix-Kennungen widersprüchlich (20594, 101597 …); Folgentitel TMDB-Staffel 191788 (7 von 24).

### C. Ratschen (nur sinkende Zahlen)

| Datei | zählt | Wert/Grenze | je Titel | Wirkung |
|---|---|---|---|---|
| `data/streaming-luecke-stand.json` | Haupttitel ohne Streaming-Weg / ohne Weg | 06.11.: 1.044/316; heute 990/201 | ja | Warnung |
| `data/disc-archiv-stand.json`, `disc-suchlinks-stand.json` | Disc ohne Verweis / Namenssuche (Handlink-Ratsche entfiel 17.12.) | 20 / 0 | ja | Warnung |
| `data/gleiche-adresse-stand.json` | Amazon-Seite mit Handbelegen zweier Titel | Grenze 0, erlaubt 6 | ja | Warnung |
| `check-cover-vorschau-bestand.ts` | Cover, aber Standardbild als Vorschau | Grenze 27 | ja | Warnung |
| `check-prime-seite-ohne-weg-bestand.ts` | Prime-Titelseite ohne Weg | Grenze 290 | ja | Abbruch |
| `tools/kalender-plausibilitaet-grenzen.json` | 6 Kalenderregeln (z. B. erschienen ohne Termin 0, Prime ohne Titelseite 4) | s. Datei | ja | Abbruch |
| `data/joyn-luecke-ausnahmen.json`, `check-handbelege.ts` `OFFEN_OHNE_ZUORDNUNG` | Joyn ohne Weg 2 Ausnahmen/4 offen; Netflix-Staffelliste 1 | — | ja | Warnung/Abbruch |
| `tools/design-klassen-grenzen.json`, `umfang-grenzen.json` | alte Farbklassen, Überlängen (Code, nicht Daten) | — | Datei:Zeile | Abbruch (`check:logic`, PR-Kette) |
