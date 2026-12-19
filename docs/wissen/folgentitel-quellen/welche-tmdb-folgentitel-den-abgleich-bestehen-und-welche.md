## Welche TMDB-Folgentitel den Abgleich bestehen — und welche nicht (09.12.2026, Prüferrunde 2 zu PR 6380)

Messung am Zweig `fix/tmdb-banner-folgentitel-0912` über **alle** Titel mit TMDB-Folgenliste: Bestand `data/tmdb-folgen.json` plus Frischabruf für die 42 Kurzserien ohne Eintrag und die 38 Einträge ohne `en` (`tv/{id}`, `season/{n}` in `de-DE` und `en-US`, Schlüssel aus env, nichts nach `data/cache/`). Als „schon benannte Folgen" (`vorhanden`) gelten zwei Grenzen: die aniSearch-Liste `data/anisearch-folgen.json` (so fängt der Bau an) und die gebaute Datei `public/data/folgen/<id>.json` (Obergrenze, enthält schon TMDB-Titel und bestätigt sich dadurch selbst).

### Jahrestoleranz ±1: in der Gegenprobe gedeckt, in der Kurzserie nicht

| Weg | Fälle, die **nur** durch ±1 angenommen werden | Entscheidung |
|---|---|---|
| `tmdbStaffelMitGegenprobe` | 1 (aniSearch-Grenze) bzw. 4 (Dateigrenze) | ±1 bleibt |
| `tmdbKurzeSerie` | 0 von 63 Kurzserien mit TMDB-Kennung; alle 9 angenommenen haben dasselbe Jahr | Toleranz auf 0 |

Der eine Fall mit aniSearch als Grundlage: **Monster Rancher** (13201, TMDB 15130). Unser Beginnjahr 2000, TMDB führt drei Staffeln (26 F/1999, 22 F/2000, 25 F/2001); nur die von 2001 hat unsere 25 Folgen — und trägt an **allen 25 Nummern** denselben deutschen Titel wie die aniSearch-Liste („Rückkehr", „Mocchis großes Ziel", „Kampf um Tiger" …). Dasselbe Werk, dasselbe Deutsch, ein Jahr Unterschied im TMDB-Datum.

Die drei weiteren Fälle der Dateigrenze — Shaolin Wuzang (102501, TMDB 58394, 2006 gegen 2007, 26 von 26 gleich), Es war einmal … Amerika (10004750, TMDB 5065, 1992 gegen 1991, 26 von 26; derselbe Titel steht schon im ±1-Kommentar von `tmdbFolgentitel`) und Miraculous Staffel 2 (10013153, TMDB 65334, 2017 gegen 2018, 15 von 15) — haben **keine** aniSearch-Folgenliste. Im Bau ist ihr `vorhanden` damit leer, die Gegenprobe läuft wegen `MIN_VERGLICHEN = 5` nicht an; ihre Titel kommen aus anderen Wegen. Kein Fall, in dem das ±1 eine sonst eindeutige Zuordnung verhindert (0 von allen).
