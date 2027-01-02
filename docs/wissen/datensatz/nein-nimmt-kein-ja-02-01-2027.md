## Ein Nein zu einzelnen Folgen nimmt kein Ja für andere weg (02.01.2027)

Neo Yokio (-74044) stand bei Netflix ohne Sprache da, obwohl die Folgen 1–6 deutsch gemessen sind: Die letzte Zeile sagt „Folge 7 ohne deutschen Ton“. Am selben Tag verlor One Piece (21) seinen Netflix-Weg ganz, weil die letzten drei Meldungen die Folgen ab 1089 verneinen.

**Ursache, für Anime und Cartoons dieselbe:** `verschmelze` (`pipeline/lib/dub-confirmed.ts`) mischte die Folgenbereiche zweier Zeilen richtig, nahm `dub` aber aus der letzten Zeile. Mit `dub: false` überspringt der Cartoon-Bau den Beleg, der Anime-Bau streicht den Weg.

**Regel jetzt** (`mischeFolgen`, eine Stelle für beide):

1. Nennen beide Zeilen Folgen, heißt `dub: true` „irgendeine Folge ist deutsch“. Die Reihenfolge in der Datei zählt nicht mehr.
2. Zu derselben Folge gilt das jüngere Urteil, am selben Tag das Nein.
3. Ein jüngeres Nein zur ganzen Seite oder „nicht verfügbar“ löscht die Bereiche davor. Eine spätere Teilmeldung holt sie nicht zurück.
4. Ein jüngeres Ja zu einer ganz gelesenen Amazon-Seite („alle 12 Folgen geprüft“, ohne Bereiche) ergänzt die ältere Teilmeldung. Nur, wo Seite und Titel gleich zählen: nicht bei Cartoons und nicht, wenn der alte Bereich mitten im Titel beginnt (Yu-Gi-Oh! Zexal: 49 Folgen, bei uns ab 50).
5. Ein Ja, dessen Folgen niemand kennt, verliert weiter gegen ein jüngeres Nein mit Folgen.

**Gezählt** an 4818 verschmolzenen Belegen (Stand 6dbad80ddb): Regel 1 traf zwei Seiten, Neo Yokio und One Piece. Regel 4 traf drei: Gundam GQuuuuuuX (185213), Kill Blue (198113), Infinite Dendrogram (107420).

**Mehrere Seiten je Anbieter:** Cartoons nahmen Adresse und Bereiche aus der jeweils letzten Zeile der Datei, auch aus zwei verschiedenen Seiten. Jetzt wählt `besterWegBeleg` wie bei den Anime eine Zeile; eine Ja-Zeile geht einer Kanal-Seite ohne Urteil vor. Von 126 Paaren mit mehreren Belegen änderten sich 21, alle bei Prime: Gezeigt wird die Seite mit den meisten geprüften Folgen.

Probe: `pipeline/check-nein-nimmt-kein-ja.ts`.

**Dabei gefunden, in den Belegen berichtigt:**

- One Piece: Sechs Netflix-Meldungen trugen die Nummer innerhalb der Staffel (1–16 statt 62–77).
- Saiki K. (21804): Die „deutsche Folge 1“ heißt „Neuauflage der spielsüchtigen Mädchen“ und ist Folge 1 von Kakegurui ×× (100876), gemeldet nach einem Seitenwechsel. Ohne sie gibt es keinen deutschen Weg, der Titel steht nicht mehr im Bestand (`nichtImBestand`).
- Karmas Welt: 81516765 zeigt Musikvideos, die Serie steht unter 81021116. Rhyme Time Town: 80226787 statt der Mitsing-Serie. Beide Links stehen ohne Sprachurteil.
- DuckTales (-72350): Alle drei Staffeln stehen laut JustWatch unter entity-4da7fce0. Was entity-8603eb8d ist, weiß niemand.
