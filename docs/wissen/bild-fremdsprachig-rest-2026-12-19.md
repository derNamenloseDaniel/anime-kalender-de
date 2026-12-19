# Mangel `bild-fremdsprachig`: Rest nach PR 7207 (97 offen am 19.12.2026)

Messung am Register auf `zug` (`node tools/maengel.mjs`: 97 offen) und an den Bestandsdateien `data/tmdb-poster.json`, `data/tmdb-banner.json`, `data/tmdb-titles.json`, `data/tmdb-poster-grund.json` sowie `public/data/titles.json`. Kein TMDB-Abruf. Je Titel wurden die Zweige von `fremdeBilder` (`pipeline/lib/bild-sprache.ts`) einzeln ausgewertet.

## Einordnung der 97 Fälle

| Gruppe | Fälle | Beispiele (Kennung, Titel, Grund) |
|---|---|---|
| a) Beleg im Repo, die Regel las ihn nicht | 29 | 1731 Tales of Symphonia: Sylvarant Arc; 21416 One Punch Man OVAs; 13357 Highschool D×D: Mini-Episoden. Grund: `miss` ohne `suchfehler` in `data/tmdb-titles.json` und leere Plakatsuche, also keine Kennung und kein TMDB-Werk, aus dem ein Hintergrundbild kommen könnte |
| b) Es gibt kein eigenes Bild, braucht Handarbeit oder ein Bild eines anderen Teils | 57 | 551 Baki (2), 2571 Die Biene Maja, 647 In a Distant Time: Der Traum der Hortensie (alle `fremd-bleibt`: TMDB-Serienbild eines anderen Teils, AniList hat keins); 365 Fake und 182578 Mission: Yozakura Family (Grund „unsicher“, Kandidaten warten auf eine Handentscheidung) |
| c) Unklar oder Abruf steht aus | 11 | 213052 Dengeki Daisy (Plakatsuche noch nicht gelaufen, 9 Fälle); 336 Meine Liebe (TMDB kennt ein Werk, die Kennung wird verworfen); 173172 Dorohedoro: Staffel 2 (Bau nimmt ein anderes Cover) |

29 + 57 + 11 = 97. In b) sind es 55 Fälle `fremd-bleibt` und 2 mit Kandidaten.

## Die Lücke (Gruppe a)

`bildOhneTmdbWerk` nahm bisher nur Handzeilen `ohne: true` und die Staffelteile der Reihenserie (`nurStaffelDerReihe`) als „TMDB hat kein Banner“. Titel, deren Namensabgleich fertig nichts fand, blieben „nie gesucht“, obwohl `holeBanner` nur Titel mit Kennung abfragt und das Plakat derselben Titel schon als „TMDB hat keins“ zählt (`p === null` im Zweig für AniList-Cover).

`ohneTmdbTreffer` (`pipeline/bau/banner-serienbild.ts`) nimmt einen Titel erst auf, wenn alle vier Bedingungen zugleich gelten:

- Der Eintrag in `data/tmdb-titles.json` ist `miss` ohne `suchfehler` (ein gescheiterter Abruf trägt den Vermerk seit PR 5119, alle 29 Einträge sind jünger) und ohne Kennung.
- Die Plakatsuche ist leer (`null`), nicht „nie gesucht“.
- Der Grund in `data/tmdb-poster-grund.json` ist nicht „unsicher“, „mehrere Kandidaten“ oder „kein Plakat“.
- Der Bau hat kein TMDB-Cover (Titel 336 bleibt offen).

Die 29 Fälle sind nicht gestrichen, sondern Ausnahme `keine-lesbare-fassung`.

## Was bleibt

Die 55 Fälle `fremd-bleibt` lösen nur ein Banner eines anderen Reihenteils (`banner-franchise.ts`) oder Handarbeit; ein Abruf hilft nicht. Die 9 Fälle ohne Plakatsuche erledigt der nächste Plakatlauf.
