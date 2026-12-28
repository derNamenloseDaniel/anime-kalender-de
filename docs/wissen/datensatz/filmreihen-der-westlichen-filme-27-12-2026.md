## Filmreihen der westlichen Filme (27.12.2026)

Anlass: „Spider-Man: Beyond the Spider-Verse“ (`-100911916`) zeigte keine Nummern, obwohl die Rohdatei die TMDB-Reihe führte.

- **Quelle:** Feld `reihe` in `data/animationsfilme.json` (TMDB `belongs_to_collection`), kein eigener Abruf, keine Handliste. Ab zwei Teilen entsteht eine Reihe; Sammelreihen (LEGO DC, Peanuts) zählen mit.
- **Weg:** `pipeline/lib/film-reihen.ts` (Regel) und `pipeline/bau/film-reihen.ts` (`ordneFilmReihen`, gerufen in `schreibeZusatzdateien`, weil erst dort die Reihen der Anime feststehen). Ausgabe wie bei den [Cartoons](../cartoon-reihen.md): `franchiseId` am Film, Glieder in `franchises.json`.
- **Zwilling:** Führt der Anime-Bestand einen Film der Reihe, treten die übrigen Filme der Reihe dieses Anime bei (`franchiseId` positiv). Nur über eine eindeutige TMDB-Filmkennung; sonst fehlt der Teil. 27.12.2026: Miraculous, Boonie Bears, Pororo. `ausgabe-kennung.ts` übersetzt die Reihe deshalb auch an negativen Titeln. Westliche Serien (`cartoons.json`) zählen bei TMDB in einem anderen Nummernkreis und sind nie Zwilling.
- **Reihenfolge:** `nachKinostart` (`shared/film-reihe.ts`), nicht `nachJahrUndId`: Film-Kennungen sind negativ, innerhalb eines Jahres liefen sie rückwärts (20 Reihen, etwa Monster High 2012).
- **Kein „ohne Synchro“ am Film:** `ohneBelegteSynchro` traf 81 Filme, 43 davon tragen „laut JustWatch deutsch“. Offen ist nicht widerlegt.
- **Bündeln:** Datenbank, Suche und News nehmen `buendelKennung` (`shared/film-kennung.ts`), nie `franchiseId ?? id`: Ein Film bleibt dort eine eigene Karte.
- **Cover bleibt in `franchises.json`** (rund 14 der 34 KB gzip Zuwachs): Die Reihenliste zeigt Filme als Karten, und aus dem Kalender geöffnet kennt das Panel die übrigen Filme nur aus dieser Datei. `cover-luecken.ts` lässt Filme aus, `kennungen-erzeugen.mjs` vergibt keine Kennung für negative Reihenschlüssel.
- **Ohne eigene Seite:** 133 der 653 Filme haben keine Seite unter `/t/` (`vergibSeiten`, Dateibudget). Ihre Nummer öffnet das Panel wie jede andere.
- **Prüfungen:** `check-film-reihen.ts`, `check-film-reihen-bau.ts`, am Bestand `check-film-reihen-bestand.ts`.
