# Mangel `bild-fremdsprachig`: die zwei Fälle „TMDB-Kennung verworfen“ (19.12.2026)

Fortsetzung von `bild-fremdsprachig-tmdb-2026-12-18.md`. Gemessen an `data/tmdb-poster.json`, `data/tmdb-titles.json`, `data/justwatch-audio.json`, `data/tmdb-folgen.json` und `public/data/titles.json`; kein TMDB-Abruf.

## 173172 Dorohedoro: Staffel 2 — falsch verworfen, behoben

- Das Staffelplakat liegt im Bestand (`/mUkyHXRlOPCCCBgytIq6ZJO1EkM.jpg`, 2000 × 3000, ein anderes Bild als das der Serie 105228; `tmdb-folgen.json` führt für die Serie 94404 drei Staffeln).
- `sperreSerienTreffer` (`pipeline/lib/treffer-erben.ts`) sperrt den ONA: JustWatch führt ihn unter `/de/Serie/Dorohedoro`, Name und Folgenzahl passen nicht, und die TV-Serie 105228 trägt denselben JustWatch-Schlüssel. Die Sperre wanderte in `tmdbMehrdeutig` und damit in `ohneGeteilteFilme`, das Plakat und Banner des Titels verwarf (Bau-Log „TMDB-Plakate verworfen“).
- Der Grund der Sperre (der Titel soll keine Angaben der Serie erben) trifft das Plakat nicht: Ein Titel ohne eigene Kennung in `tmdb-titles.json` bekommt sein Plakat aus der Staffelwahl oder der Namenssuche je Titel.
- Regel jetzt: Das Plakat verliert nur, wer einen eigenen, verworfenen TMDB-Treffer hatte (`bilderMitSperre`; das Banner verliert weiter jeder gesperrte Titel, denn ohne eigene Kennung wird nie eines abgerufen, 8460 trug ein altes, `check:anilist-bestand` meldete es; `pipeline/lib/tmdb-eindeutig.ts`). Am Bestand betrifft das 2 Titel: 173172 und 8460 (Mirai Nikki OVA). Verworfen bleiben 7902, 8465, 100305 und 107622 (eigener Serien-Treffer; ihr Plakat ist das der Serie).
- Rechnung der Regel (`fremdeBilder`) mit und ohne Plakat: 173172 offen → Ausnahme `keine-lesbare-fassung` (97 → 96 offen), 8460 Ausnahme → kein Mangel.

## 336 Meine Liebe — nicht verworfen, nie abgelegt

- `tmdb-titles.json` führt `miss` (Namensabgleich, zuletzt 14.12.). Nur `suchePlakat` (`pipeline/lib/tmdb-plakat-suche.ts`) findet `tv/34662` und speichert das Plakat ohne Kennung; deshalb fragt `holeBanner` nie.
- TMDB führt dort zwei Staffeln (336 und 771 „Wieder“, je 13 Folgen). Das Serienbild gälte nach `serienbildFremd` nicht als belegt für einen Teil, das AniList-Banner stünde also zu Recht.
- Keine Handkennung: Sie bräuchte einen TMDB-Beleg, den AniList und Wikipedia nicht liefern. Der Fall bleibt offen, bis ein Plakatlauf die Kennung ablegt oder ein Handbeleg vorliegt.
