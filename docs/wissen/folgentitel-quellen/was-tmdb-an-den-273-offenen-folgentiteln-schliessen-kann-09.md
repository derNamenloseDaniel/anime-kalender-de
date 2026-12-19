## Was TMDB an den 273 offenen Folgentiteln schließen kann (09.12.2026)

Messung am Stand `origin/zug` f2e3da49 (Register: `folgentitel` 273 offen, `banner` 1 offen), alle 136 Titel mit TMDB-Kennung und alle 99 Kurzserien frisch abgerufen (`tv/{id}`, `season/{n}` mit `language=de-DE` und `en-US`, Schlüssel aus env; nichts nach `data/cache/`). „Deutsch“ heißt hier `echterTitel`: nicht leer, kein „Folge N“, nicht gleich dem englischen Titel.

| Klasse | Titel | Grund |
|---|---|---|
| keine TMDB-Kennung | 89 | Namenssuche fand nichts (`miss`) oder Kurzserie nie gesucht; meist spätere Staffeln, 2026er-Ankündigungen ohne Folgen |
| TMDB hat nur englische oder leere Titel | 125 | z. B. Chibi Maruko-chan, Hamtaro, Macross: TMDB führt die Folgen, aber nicht auf Deutsch |
| TMDB hat Deutsches, keine fehlende Nummer sicher zuzuordnen | 42 | Folgenzahl oder Jahr weichen ab (Pokémon, Miraculous, Youkai Watch), Anthologien |
| teilweise gedeckt (Lücke bleibt) | 8 | TMDB kennt nur einen Teil der fehlenden Titel; 6 davon schon mit den alten Regeln, sobald der Wochenabruf frische Daten holt |
| **neu geschlossen** | **6** | Baki (2) 551, Bakugan Mechtanium Surge 10330, Nukitashi 174188, Strike Witches Operation Victory Arrow 20650, Manga Love Story 10009632, Oni 10020607 |
| Film bei TMDB / 404 | 3 | 4138; 185874, 195539 |

**Ursache der sechs:** `tmdbFolgentitel` verlangt Serienname, genau eine passende Staffel und mindestens sechs Folgen. Baki hat bei TMDB zwei Staffeln zu 24 Folgen im selben Jahr, Bakugan und Nukitashi heißen bei TMDB anders als bei uns, drei OVA/ONA haben 3 bis 4 Folgen. Neu (`bau/folgentitel-tmdb-gegenprobe.ts`, im Bau hinter den alten Wegen): (1) genau **eine** Staffel gleicher Länge und Jahr (±1) muss an mindestens 5 schon benannten Folgen zu 90 % dieselben Titel tragen, der Name zählt dann nicht; (2) Kurzserien (OVA, ONA, TV, 2 bis 5 Folgen) nehmen die eine TMDB-Staffel bei gleichem Namen, gleicher Länge und gleichem Jahr (±1). Gegenprobe an der Gesamtheit (alle Titel mit Folgenliste): 60 Titel, die der alte Bau ablehnt, nehmen die neuen Wege an; bei 52 ändert sich nichts (sie tragen schon alle Titel, die neuen Wege füllen nur Lücken), 8 gewinnen Titel, und alle 8 sind offene Mängel. Der Sammler holt Kurzserien mit (`tmdbFolgenNutzbar`), vorher kamen sie nur bei Dub-Lücke dran (10009632 hatte nie einen Eintrag).

**Offen bleibt:** Die 125 ohne deutschen Titel bei TMDB sind kein Bauproblem; sie schließen nur aniSearch, Crunchyroll, RTL+ oder `folgentitel-hand.yaml`. Fünf Einträge (918, 20657, 174188, 195153, 20905) stammen vom 28./29.08.2026 ohne `en` und tragen dem Bau nichts, obwohl der Wochenabruf sie zuerst wählen müsste (Auswahlsimulation: Plätze 38 bis 233 von 240); ob der Abruf in der Cloud sie erreicht, zeigt `data/tmdb-folgen.json` nach dem nächsten Lauf.

**Banner:** Der eine offene Titel (220622, Steel Ball Run 4th–6th, Netflix 2027) hat bei TMDB keinen Eintrag (Suche tv/movie mit vier Namen: nur „JoJo's Bizarre Adventure“ 45790). Handzeile `ohne: true` in `data/tmdb-von-hand.yaml`; die Regel `banner` nimmt ihn damit als Ausnahme `kein-banner-bekannt` (`check-folgentitel-gegenprobe.ts`, rot ohne die Zeile). Der Datenbau lief lokal nicht (`data/cache/` fehlt), die Zählung ändert der nächste Bau in der Cloud.
