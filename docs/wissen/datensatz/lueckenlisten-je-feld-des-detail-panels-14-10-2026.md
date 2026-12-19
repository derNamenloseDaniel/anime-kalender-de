## Lückenlisten je Feld des Detail-Panels (14.10.2026)

`npm run data:lueckenlisten` (`pipeline/lueckenlisten.ts`, nach dem Bestandsbau) schreibt nach `daniel-zum-abarbeiten/listen/luecken/` (nicht im Repo, wie die anderen Arbeitslisten; der Bau in CI schreibt sie nicht) je Feld eine Datei und `00-uebersicht.md` mit Zahlen und Datum. Gemeinsamer Rahmen `lib/luecken-rahmen.ts`, eine kleine Prüfung je Feld in `lib/luecken-felder.ts` (Cover SD/HQ, Banner, deutscher Titel, Handlung, Studio, Jahr, Folgenzahl, Bezugsweg, Quellenbeleg mit Bild; bedingt: Sprecher, Trailer, FSK, Bewertung, Schlagworte), Laden in `lib/luecken-kontext.ts`. Ein neues Feld ist ein Eintrag in `FELDER`.

- **Liste A** (zuerst): Termin von −90 bis +180 Tage oder mindestens 1.500 aniSearch-Stimmen (`A_MIN_STIMMEN`; gemessen 13.10.2026: A 675, B 2.249; Bericht `berichte/lueckenlisten-inventur-2026-10-13.md`). **Liste B**: der Rest. Innerhalb nach Stimmen absteigend; Zeile = Titel mit Link ins Panel (`#/woche?t=<id>`), Jahr, Stimmen, Grund, Hinweis.
- Die Bekanntheit ist die Stimmenzahl der archivierten aniSearch-Seite (`parseStimmen`), nicht die Wertung. Katalog und Cartoons haben vorerst keine Liste.
- Gegenprobe im Lauf: Titel, Jahr und Cover müssen mit `data/luecken-titel.json` übereinstimmen (sonst eine Logzeile); `tools/lueckenlisten.test.mjs` rechnet A/B-Regel, Sortierung und A + B = Hauptbestand nach.
- Ersetzt `listen/banner-luecken.md` (Stand 11.10.2026, wurde im Plakat-Lauf geschrieben): Der Plakat-Lauf schreibt sie nicht mehr, die Banner-Liste ist `listen/luecken/banner.md`.
