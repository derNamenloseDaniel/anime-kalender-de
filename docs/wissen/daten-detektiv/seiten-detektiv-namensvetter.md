## Anbieter eines gleichnamigen Titels: DD-63 (26.12.2026)

**Anlass:** „Recess“ (1976, -136551) zeigte Disney+, das zu „Recess“ (1997, Disneys Große Pause, -1546) gehört.

**Ursache:** TMDBs Anbieterliste. TMDB führt an beiden Nummern dieselbe Liste, JustWatch kennt die Nummer des alten Titels nicht (`ohneTreffer`). Für Anime verwirft `tmdb-angebote-kopie.ts` solche Kopien seit dem 22.11.2026, die Cartoons liefen daran vorbei.

**Fix:** `pipeline/lib/cartoon-namensvetter.ts` leert im Bau die Liste, wenn Name und Anbieter gleich sind, mindestens fünf Jahre dazwischen liegen, JustWatch diesen Titel verfehlt und den anderen unter dessen Jahr führt (ohne Jahr: mit der Folgenzahl der ersten Staffel). Der Titel bleibt, er verliert nur die Wege.

**Stand 26.12.2026, sechs Listen:** Recess 1976, Yakari 1983, Sylvanian Families 1987, Les tres bessones 2026 (sichtbar) sowie Tara Duncan 2021 und Der kleine Eisbär 1992 (keine sichtbare Pille). Eine Websuche fand für die ersten fünf weder einen Beleg für eine deutsche Fassung noch eine Quelle dagegen; Der kleine Eisbär ist eine deutsche Produktion.

**Regel DD-63** (`tools/daten-detektiv/regeln-seite-namensvetter.ts`, täglich): Ein Titel nennt nur Anbieter seines Namensvetters und hat dort keine eigene Adresse. Vor dem Fix 6 von 27 Paaren, danach 2:

- **Barbie, -89092 (2018) gegen -335643 (2026):** JustWatch hängt die Serie von 2018 (fünf Staffeln, 68 Folgen) an die TMDB-Nummer der neuen. Dort liegen auch Handbelege zu `netflix.com/title/81184735`, laut Netflix „Go Team Roberts“ (-211638). Welche Belege umziehen, muss ein Mensch entscheiden.
- **Bee and PuppyCat, -61174 (2014) gegen -205783 (2022):** beide mit derselben Netflix-Seite, JustWatch führt sie an beiden Serien.
