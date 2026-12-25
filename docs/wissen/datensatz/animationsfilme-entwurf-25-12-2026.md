## Westliche Animationsfilme: eigener Bestand (25.12.2026)

Auftrag: „finde weitere titel die bei uns fehlen und füg alle hinzu“. Kein Sammler holte westliche Animationsfilme (Coco, Klaus, Zoomania 2).

**Dateien:** Sammler `pipeline/fetch-animationsfilme.ts` (täglich, `data:animationsfilme`), Rohbestand `data/animationsfilme.json` (behält alles), Regel `pipeline/lib/animationsfilm.ts`, Zwilling `lib/animationsfilm-zwilling.ts`.

**Kennung:** `-(100 000 000 + tmdbId)` (`shared/film-kennung.ts`). TMDB zählt Filme und Serien getrennt; Serien bleiben bei `-tmdbId`.

**Kandidaten:** TMDB (in DE verfügbar, angekündigt, deutscher Kinostart seit einem Jahr) und der Animationsfilm-Katalog von JustWatch (45 Abrufe).

**Aufnahme (25.12.2026, 4492 Filme roh, 2417 aufgenommen):** japanisch 732, Anime-Zwilling 89, kurz (unter 40 Min. und unter 100 Stimmen oder TMDB-„Video“) 1151, ohne Beleg 19, erschienen ohne deutschen Bezug 83, erwachsene 1. Zwilling: TMDB-Filmkennung, sonst Name, Jahr (±1) und Laufzeit (±10), nie der Name allein.

**Deutscher Ton:** Originalsprache `de` oder JustWatch-Tonspur `de`; 1425 von 2417. Gegenprobe an Anime-Filmen mit belegter deutscher Fassung: JustWatch meldet `de` bei 395 von 537 (74 %), ein fehlendes `de` belegt also nichts (Klaus: Netflix meldet keine Spur). Falsch-positiv war nur an 3 Filmen ohne Synchro prüfbar (0). Deshalb wie bei den Serien: Hinweis „laut JustWatch“ am Titel, nie `dub` am Verweis; ohne Beleg „ungeprüft“.

**Kinostart:** nur TMDB Region DE, Typ 3 (`kinoDe`); er belegt keine Synchronfassung.

**Größe:** roh 4,5 MB (nicht ausgeliefert).

**Offen: Anzeige (zweiter PR).** `public/data/animationsfilme.json` ohne Beschreibungen (nachladen), Ziel: Startbild unverändert. Stellen, die Film-Kennungen kennen müssen:

- `datenbank-kopf.json` wird aus `cartoons.json` und den Kacheln geschnitten; Filme gehören in die Rechnung.
- `web/src/lib/data.ts` `loadCartoons`, `detail/weitere.tsx` (ähnliche Titel), `detail/verweise.ts` (baut `/tv/`, Filme brauchen `/movie/`).
- `titel-bloecke.ts` (`id < 0` liest Serien-Folgen), `autoKennung`, `build-share-pages.ts`, `bau/cartoon-kern.ts`.
- `seiten-titel.ts` und `antwort.westlichJwNeben` sagen „Serie“.
- Tägliche Invariante: beliebter Animationsfilm ohne ausgelieferten Eintrag.
