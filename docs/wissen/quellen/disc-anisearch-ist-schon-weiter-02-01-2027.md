## Disc: aniSearch ist schon weiter als die Meldung (02.01.2027, N254)

**Regel.** Nannte die aniSearch-Seite einer Ausgabe unseren Tag früher selbst und nennt heute einen späteren, gilt der spätere, auch gegen eine jüngere Anime2You-Tabelle oder Monatsübersicht. Die Meldung wiederholt dann einen Stand, den aniSearch schon verlassen hat. Ist das für einen Band so, gilt dieselbe Meldung auch für die übrigen Bände des Titels nicht mehr als jünger. Code: `pipeline/lib/disc-anisearch-weiter.ts`, angewendet in `disc-anisearch-datum.ts`.

**Beleg.** Die Verschiebungstabelle vom 19.12.2026 (1087082) hat 14 AniMoon-Zeilen. Verglichen mit den 66 committeten Ständen von `data/disc-ausgaben.json`:

| Neuer Tag der Tabelle | Zeilen |
|---|---|
| stand bei aniSearch schon am 25.11., 06.12. oder 13.12. | 11 |
| hatte aniSearch da schon wieder verlassen (Takamine Vol. 2 und 3) | 2 |
| anderer Tag (Virgin Road Vol. 2: 08.01. gegen 15.01.) | 1 |

Kein Tag, den aniSearch verlassen hatte, kam später zurück. Anime2You hinkt bei AniMoon also ein bis drei Wochen nach.

**Gedächtnis.** `data/anisearch-artikel.json` merkt je Artikel zusätzlich `tageVorher`. Der Sammler schreibt es fort, der Anfang (65 Artikel) stammt aus den committeten Ständen.

**Gesamtausgaben.** Der Vergleich lief bis dahin nur über die Nummer (Vol., Box). Gesamtausgaben haben keine, ihr aniSearch-Tag wurde nie gelesen: vier AniMoon-Boxen standen seit dem 13.12. falsch. Jetzt verknüpft der gemeinsame frühere Tag.

**Bocchi the Rock! Vol. 2** (bis dahin „nicht entscheidbar“): aniSearch nannte ab 25.11. den 15.01. und ab 06.12. den 05.02. Die Januar-Übersicht (Stand 22.12.) wiederholt den 15.01.; es gilt der 05.02.

**Grenzen:** nur später, nie früher; nur Ausgaben mit deutschem Ton; kein Platzhalter (31.12., Monat ohne Tag); steht ein Shop oder Verlag in den Quellen, gilt er.

### Gegenlesen 02.01. bis 31.03.2027

Verlags- und Shopseiten (AniMoon, AKIBA PASS, polyband, Anime Planet, LEONINE, peppermint, Anime House) sind aus der Cloud gesperrt (Proxy, 403), ihre robots.txt ist ungelesen. Gelesen wurden 278 Anime2You-Artikel über `/wp-json/wp/v2/posts` mit 24 Abrufen: eine Abfrage liefert bis zu 100 Artikel samt Text.

Kino: kino.de, Filmstarts und insidekino sind ebenso gesperrt. Zwei TMDB-Tage widersprechen Suchtreffern und sind offen: CoComelon: The Movie (18.03. gegen 04.02.) und Aufstand der Tiere (25.03.2027 gegen 29.10.2026).
