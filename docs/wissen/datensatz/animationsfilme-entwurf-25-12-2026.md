## Westliche Animationsfilme: eigener Bestand (25.12.2026)

Auftrag: „finde weitere titel die bei uns fehlen und füg alle hinzu“. Kein Sammler holte westliche Animationsfilme (Coco, Klaus, Zoomania 2).

**Dateien:** Sammler `pipeline/fetch-animationsfilme.ts` (täglich, `data:animationsfilme`), Rohbestand `data/animationsfilme.json` (behält alles), Regel `pipeline/lib/animationsfilm.ts`, Zwilling `lib/animationsfilm-zwilling.ts`.

**Kennung:** `-(100 000 000 + tmdbId)` (`shared/film-kennung.ts`). TMDB zählt Filme und Serien getrennt; Serien bleiben bei `-tmdbId`.

**Kandidaten:** TMDB (in DE verfügbar, angekündigt, deutscher Kinostart seit einem Jahr) und der Animationsfilm-Katalog von JustWatch (45 Abrufe).

**Aufnahme (25.12.2026, 4780 Filme roh, 2417 aufgenommen):** kein Animationsfilm bei TMDB 222, tot 66, japanisch 732, Anime-Zwilling 89, kurz (unter 40 Min. und unter 100 Stimmen oder TMDB-„Video“) 1151, ohne Beleg 19, erschienen ohne deutschen Bezug 83, erwachsene 1. Zwilling: TMDB-Filmkennung, sonst Name, Jahr (±1) und Laufzeit (±10), nie der Name allein.

**Deutscher Ton:** Originalsprache `de` oder JustWatch-Tonspur `de`; 1425 von 2417. Das ist ein Hinweis, kein Beleg: An 293 Anbieter-Wegen von Anime-Filmen meldet JustWatch bei belegt deutschen nur 165 von 268 (62 %) `de`, ein fehlendes `de` heißt also nichts (Klaus: Netflix ohne Tonspur). Falsch-positive sind **nicht messbar**: Kein Weg mit belegtem „nicht deutsch“ hat ein JustWatch-Angebot. Deshalb wie bei den Serien: Hinweis „laut JustWatch“ am Titel, nie `dub` am Verweis.

**Kinostart:** nur TMDB Region DE, Typ 3 (`kinoDe`); er belegt keine Synchronfassung.

**Größe:** roh 4,5 MB (nicht ausgeliefert).

**Anzeige (25.12.2026):** Bau `pipeline/bau/animationsfilme.ts` schreibt `public/data/animationsfilme.json` und die Kinotermine; die Handlung liegt wie bei den Serien in `synopses/c<n>.json` (`cartoon-handlungen.ts`), gezeigt wird nur unser Satz, sonst der Hinweis (26.12.2026: noch kein Satz für Filme); `loadCartoons` lädt Filme mit den Serien, nur Datenbank und direkt geöffnetes Panel.

- Gemessen: 319 KB gzip (Budget 350 KB), Datenbank vollständig am Handy (1,6 Mbit/s, CPU 4x) 16,9 → 18,5 s, erste Liste unverändert.
- Teilen-Seite nur mit belegter deutscher Fassung oder Kinotermin (188 statt 2417; Dateibudget 15 000).
- Kinotermine erst ab dem 25.12.2026, nie 01.01./31.12.; `sprache: offen`, außer bei deutschem Original.
- Alter Film in einer Meldung: nur der genaue Name zählt (`alterFilm` in `lib/meldungen.ts`).
- Invariante DD-62 (`tools/daten-detektiv/regeln-filme.ts`).
- Kauf, Leihe, kleine Abos (28.12.2026): Der Sammler speichert auch die Adressen von Apple TV, Amazon Video, maxdome und anderen (dieselbe JustWatch-Antwort, kein Abruf mehr); sie stehen in `synopses/c<n>.json` (`bau/film-wege.ts`), nicht in `animationsfilme.json`, und kommen mit der Handlung ins offene Panel.
- Liste (28.12.2026, N205): Anbieter aus dem Kopfsatz ohne Adresse stehen unter den Pillen als Text je Angebotsart (`jw-genannt.ts`, `dubHinweis.arten`), nach allen Wegen mit Link; die Kopfzeile wird nicht gekürzt. Einzeln als Pillen gebaut waren es bis zu zehn antippbar aussehende Zeilen, Kasten 732 statt 406 px (390 px).
- YouTube-Wege ohne Adresse (847, TMDB, JustWatch ohne Angebot) zeigen „Link folgt“; ob sie bleiben, ist offen.
- Cartoons: Folgenzahl nie unter den gemessenen deutschen Folgen (`hebeFolgenzahlAufGemessene`, Prüfung in `check-cartoon-staffeln-bestand.ts`).

**Episodenfilme (31.12.2026):** Animatrix und Batman: Gotham Knight standen doppelt auf der Seite, einmal als Anime (AniList: OVA, 9 × 11 und 6 × 13 Minuten), einmal als Film (102 und 76 Minuten). `lib/animationsfilm-zwilling.ts` verglich nur die Laufzeit je Folge; jetzt zählt auch die Summe aller Folgen. Gemessen am Live-Bestand (2420 Filme): Name und Jahr ±1 treffen sonst kein weiteres Paar.
