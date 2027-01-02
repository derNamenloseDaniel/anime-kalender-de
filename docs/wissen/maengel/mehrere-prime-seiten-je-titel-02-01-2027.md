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

**Nachgezählt** (Bestand 674c87073f, N258): 149 Titel, 492 Seiten, davon glatt 51 Titel mit 135 Seiten (Anime 20 mit 48).

**Behoben für 48 Titel** (02.01.2027): 131 Seiten haben einen Weg bekommen, 65 gezeigte nennen jetzt ihre Folgen. Regel, Gegenprobe und Bauschritt: [prime-teile-einer-staffel-je-ein-weg-02-01-2027.md](../datensatz/prime-teile-einer-staffel-je-ein-weg-02-01-2027.md). Die Annahme, ohne Staffelnummer sei die Reihenfolge geraten, stimmte nicht: `data/folgen-zuordnung.json` kennt die Folgentitel.

**Offen, mit Grund im Bauprotokoll** („Prime-Teile ohne Weg“):
- Cartoons ohne zugeordnete Folgen: 335 Seiten (Kokosnuss, Meine Freundin Conni, Bibi und Tina). `data/cartoon-folgen.json` führt für sie keine passenden Folgentitel. Anime: 29 Seiten.
- Deutsch nicht belegt: 55 Seiten, fast alle Kanal-Titel ohne zweite Quelle (Pokémon, Sonne & Mond).
- Ab etwa vier Teilen gehören die Seiten hinter eine Pille (Pokémon: 15).
