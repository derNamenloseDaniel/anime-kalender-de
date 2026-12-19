## `bild-fremdsprachig`: Ursachen nach TMDB-Befund, nichts per Abruf schließbar (01.12.2026, Auftrag bild-sprache-0112)

Gemessen 01.12.2026 an `data/maengel.json` (**337 offen**), `public/data/titles.json`, `data/tmdb-titles.json`, `tmdb-poster.json`, `tmdb-banner.json`, `tmdb-folgen.json`; TMDB-Stichprobe mit Schlüssel (je Gruppe 3 Serien, 400 ms Abstand). Summe jeder Zeile = 337.

| Ursache | Titel | TMDB-Befund (Stichprobe) |
|---|---|---|
| TMDB-Serie von mindestens zwei Titeln geteilt (`geteilteSerien`) | 131 | Full Metal Panic! tv/39379: 4 Staffeln, 60 Folgen, Hintergründe nur je Serie (5 ohne Sprache, 4 en); Beyblade tv/54728: 3 Staffeln, 154 Folgen; Baki tv/56425: 2 Staffeln |
| Eigene Kennung, TMDB-Serie mit ≥ 2 Staffeln und mehr Folgen als der Titel | 103 | Gunslinger Girl tv/31731 (2 Staffeln, 26 Folgen), Emma tv/29310, Mushi-Shi tv/26867: ein Serienbild, kein Staffelbild |
| Keine Kennung (Namenssuche fehlerfrei ohne Treffer, kein `suchfehler`) | 103 | Der Titel ist Staffel, OVA oder Special einer größeren TMDB-Serie: „Food Wars“ führt tv/62273, „Junjo Romantica“ tv/37548, „The Familiar of Zero“ tv/35753, „Motto To Love Ru“ gehört zu tv/34742 (To Love-Ru); der Teiltitel selbst heißt dort anders oder fehlt |

Nach Bild: 279 tragen ein AniList-Banner (bewusst, `bannerEntscheidung` = `wechsel`/`anilist-luecke`), 54 ein TMDB-Serienbild eines anderen Teils ohne AniList-Banner (`fremd-bleibt`, Gruppe B), 4 haben weder Banner noch Eintrag (669, 7625, 99643, 102651: ohne Eintrag in `tmdb-titles.json`, der nächste Lauf sucht sie; es sind die 9 Titel ohne Eintrag von 2.927).

**Ergebnis: Kein Weg schließt eine Gruppe per TMDB-Abruf.** Die Daten fehlen nicht (TMDB führt zu jeder Serie Hintergründe), sie gehören nur nicht belegt zu diesem Teil: Eine Kennung für die 103 ohne Kennung führte laut 9 Namenssuchen (6 ohne Treffer, 2 auf eine Reihenserie, 1 auf ein anderes Werk, Kujibiki Unbalance tv/20736) zu keiner Serie, die dem Titel allein gehört; deren Bild `serienbildFremd` ohnehin als fremd wertet, die Zahl bliebe gleich. Ein Ersatz durch das Serienbild wäre die am 27.11. verworfene Falschangabe (JoJo 2012 mit dem Bild von Steel Ball Run). Zu schließen bliebe nur die Regelfrage (zählt ein AniList-Banner, das ein fremdes Serienbild verdrängt, als Mangel?) oder ein Handbild; beides ist eine Entscheidung, kein Abruf. Nichts gebaut, nichts doppelt gebaut: PR 5078, 4790 und die Abschnitte vom 24., 26., 28. und 29.11. decken die TMDB-lösbaren Anteile (Plakat-Nachwahl, Staffel 0, Banner der Reihe) schon ab.
