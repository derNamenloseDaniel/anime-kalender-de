# Banner-Lücke über TMDB, 18.12.2026

Anlass: Nacht-Orchester, Mängelart `banner` (Weg `auto:tmdb-banner`). Kein Code-Fehler, nur fehlender Abruf.

## Befund (`node tools/maengel.mjs`, Stand 18.12.2026)

Vorher: 5 offen, 43 Ausnahmen (Regel `keinBannerBekannt`, `pipeline/lib/maengel-regeln.ts:201`: TMDB führt `null`, kein Teil der Reihe hat ein Bild). In `data/tmdb-banner.json` stehen 85 von 2.422 Einträgen auf `null`.

| Gruppe der 5 offenen | Titel | Ursache |
|---|---|---|
| Keine TMDB-Kennung, weil nie abgefragt | 186822, 209661, 213052, 216624 | Winter-2027-Ankündigungen (seit 14.–17.12. im Bestand), noch kein Eintrag in `data/tmdb-titles.json` |
| Keine TMDB-Kennung, TMDB kennt den Titel nicht | 10022153 (Die tapfere Honigbiene, KR 1982) | `fetch-tmdb-titles.ts` ergab `miss` |
| TMDB hat kein Backdrop | 0 | – |
| Code sperrt | 0 | – |

## Weg im Code

1. Zuordnung Titel → TMDB-Kennung: `pipeline/fetch-tmdb-titles.ts` (`npm run data:tmdb`, hier mit `--nur-ohne-eintrag`) → `data/tmdb-titles.json`.
2. Banner: `holeBanner` in `pipeline/lib/tmdb-banner-abruf.ts:15`, aufgerufen aus `pipeline/fetch-tmdb-poster.ts:197`; Auswahl `waehleBanner` (`pipeline/lib/tmdb-banner.ts`, Querformat ab 1.280 px). Es fragt nur Titel mit Zuordnung ab.
3. Übernahme in den Datensatz: `bannerEntscheidung`, `pipeline/bau/produkt-regel.ts:52`.

## Was getan wurde

- `fetch-tmdb-titles.ts --nur-ohne-eintrag --limit 50`: 10 Titel ohne Eintrag abgefragt, 4 mit Kennung (284751, 317269, 325101, 334591), 1 `miss` (10022153). Die übrigen 5 Einträge gehören nicht zu den 5 offenen Fällen.
- `holeBanner`: 4 von 4 mit Backdrop (je 3840×2160).
- `bannerEntscheidung` für die 5 Titel: 4× `tmdb`, 10022153 `anilist-luecke` (kein Bild).

Nachher: 1 offen (10022153) statt 5, sobald der nächste Datenbau läuft. Das Register selbst wurde hier nicht neu gebaut: `data/cache/` ist im Lauf leer, `data:build` bricht ab, `data:fetch` wäre ein Vollabruf. Die Zahl „nachher“ ist daher an der echten Regel gemessen, nicht am Register.

## Offen

10022153 hat bei TMDB keinen Treffer. Ein Bild von Hand (`data/tmdb-von-hand.yaml`) ist nur mit Beleg möglich; nichts geraten.

## Lehre

Neue Ankündigungen bekommen ihre TMDB-Zuordnung erst im nächsten `data:tmdb`-Lauf, ihr Banner danach im Plakat-Lauf: Zwischen Ankündigung und Bild liegen bis zu zwei Läufe, daher die kurz offenen Fälle.
