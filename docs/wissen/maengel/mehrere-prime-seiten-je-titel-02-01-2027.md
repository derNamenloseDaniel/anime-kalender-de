## Mehrere Prime-Seiten je Titel, gezeigt wird meist eine (02.01.2027, N250)

Amazon verkauft viele Staffeln in Teilen mit je eigener Seite (Nana: 12 + 12 + 12 + 11). Der Bau legt je Titel und Anbieter einen Weg aus dem verschmolzenen Beleg an (`ergaenzeHandAdressen`, `pipeline/bau/09-2-linkpruefung.ts`, Karte `Kennung|Anbieter`). Die übrigen Seiten stehen in `data/dub-confirmed.yaml`, aber nicht auf der Webseite.

**Gezählt** (Bestand 8847ad6d94): Titel mit mindestens zwei Prime-Seiten verschiedener Ausgabe (gti), jede deutsch gemessen und mit weniger Folgen als der Titel.

| | Titel | Seiten, die fehlen | Folgen darauf |
|---|---|---|---|
| zusammen | 153 von 156 | 505 | 7029 |
| Anime | 48 | 176 | 2810 |
| Cartoons | 105 | 329 | 4219 |
| davon ergeben die Seiten genau die Folgenzahl | 53 | 141 | 2089 |

Die Folgen sind Seiten mal Folgen, Doppeltes (zwei Ausgaben derselben Folgen) ist darin. Besucher landen auf einem Teil, etwa bei Nana auf 12 von 47 Folgen, und sehen weder, dass es mehr gibt, noch wo.

**Darstellung gibt es schon:** `teilBereich` am Weg zeigt je Seite eine Pille „Flg. 1–12“ (`web/src/components/detail/wege-falten.ts`), die Schlüssel der Pillen unterscheiden Teile (`wege-sortieren.ts`). Ein einzelner Titel geht heute schon von Hand: jede Seite als Zeile in `data/verweise-von-hand.yaml`, ihr Folgenbereich im Beleg (Captain Tsubasa, Miraculous Staffel 5 und 6).

**Was fehlt, ist die Reihenfolge.** Bei keinem der 53 glatten Titel trägt jede Seite eine eigene Staffelnummer, nur einer hat Folgenbereiche an jeder Seite. Ohne sie ist „Teil 2“ geraten.

**Vorschlag, eigener Auftrag:**
1. Der Zuordner schreibt an jeden Teil seinen Folgenbereich, aus den Folgentiteln der Meldung (`prime_folge`), wie #8855 es für Miraculous tut. Beginnen mit den 20 Anime der glatten Gruppe.
2. Der Bau legt je Seite mit eigenem, nicht überlappendem Bereich einen Weg an, statt den ersten zu nehmen. Vorher jeden Leser prüfen, der einen Prime-Weg je Titel erwartet (`adresseDesWegs` gibt dem Termin bei zwei Wegen keine Adresse).
3. Ab etwa vier Teilen gehören die Seiten hinter eine Pille, sonst füllt Kokosnuss (17 Seiten) das Panel.
