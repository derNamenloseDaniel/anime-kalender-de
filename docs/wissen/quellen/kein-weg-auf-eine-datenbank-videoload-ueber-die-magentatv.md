## Kein Weg auf eine Datenbank — Videoload über die MagentaTV-Kennung (22.09.2026)

Daniel an „Ame & Yuki": „videoload linkt auf tmdb, das ist falsch, es muss direkt zum anbieter
linken." Gemessen: 389 Pillen bei 202 Titeln zeigten auf themoviedb.org (Videoload 146, YouTube
100, Google Play 97, freenet 10, Apple TV 9, maxdome 9 …). JustWatch hatte alle 202 geprüft und
nannte keinen dieser Anbieter dafür. Videoload kommt bei JustWatch gar nicht vor, den Dienst gibt
es aber (Wolfskinder dort mit Deutsch, Daniel mit Bild).

**Videoload und MagentaTV teilen die Gracenote-Kennung** (`GN_MV…`), die Adresse ist dieselbe bis
auf die Domain. 143 von 146 Videoload-Pillen ließen sich so richten. Videoload ist eine
Browser-Anwendung und antwortet auch auf erfundene Kennungen mit HTTP 200 — prüfbar nur von Hand:
4 von 4 Filmen richtig (Daniel). Serien tragen `/serie/<slug>/staffel-1/GN_SEASON_…` — alle 7 von Hand belegt, alle deutsch (Daniel);
ohne den Staffelteil liefen 7 Serien als „ohne Kennung“ durch. Keine robots.txt (die Adresse liefert die Anwendung).

Alles Übrige, was auf TMDB zeigte, entfällt; `pruefung.ts` bricht den Bau ab, wenn ein Bezugsweg
wieder auf themoviedb.org zeigt.

**Videoload gilt als deutsch** wie Joyn (Daniel, 22.09.2026: „.de als domain, telekom
deutschland … katalog durchstöbert, wir können annehmen das alle de sind, bis wir irgendwann ein
gegenteil beweisen"). Nachgerechnet am Datensatz vom 22.09.2026 (mit Staffelform): 143 Videoload-Wege direkt,
145 als deutsch gesetzt, 247 TMDB-Wege entfallen; danach ohne jeden Weg nur 137612 (Princess
Principal: Crown Handler 3).

**Warum JustWatch Videoload nicht nennt, TMDB aber schon** (gemessen 22.09.2026 an „Ame & Yuki",
TMDB movie/110420): TMDBs Übersichtsseite führt je Anbieter einen JustWatch-Weiterleitungslink
(`click.justwatch.com/a?cx=…&r=<Anbieteradresse>`, Klicktyp `jw-content-partner-export-api`) — mit
Videoload und genau der aus MagentaTV abgeleiteten Adresse. Die öffentliche JustWatch-Schnittstelle
(`apis.justwatch.com/graphql`, `offers(country: DE, platform: …)`) liefert Videoload weder für WEB
noch ANDROID_TV noch IOS; Joyn fehlte am 22.09. ebenfalls (am 16.09. noch da, Seite inzwischen 404).
TMDBs Partner-Export ist also vollständiger als unsere Abfrage. TMDBs API (`watch/providers`) nennt nur
den Anbieter, keine Adresse; die Übersichtsseite scheidet aus: robots.txt sperrt `Claude-User`,
`ClaudeBot` u. a. mit `Disallow: /`. Die 244 entfallenden Pillen sind damit sehr wahrscheinlich echte
Angebote ohne erlaubten Weg zur Adresse — offen, ob sie gekennzeichnet über TMDB zurückkommen.
