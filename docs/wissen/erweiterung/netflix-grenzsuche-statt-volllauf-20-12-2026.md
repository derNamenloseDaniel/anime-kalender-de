## Netflix: Grenzsuche statt Volllauf (20.12.2026)

Daniel: Netflix hat eigene Staffeln und zeigt im Dropdown die Folgenzahl je Staffel; sind erste Folge deutsch und letzte nicht, soll die Erweiterung die letzte deutsche Folge mit wenigen Messungen finden, nicht jede Folge messen („minimaler Aufwand für maximale Information“). Vorher setzte `akNetflixRandUneinheitlich` im Sammeldurchgang `vollLauf` (Black Clover: 170 Messungen), von Hand wartete es auf das Grenzfeld.

**Regel** (`extension/netflix-grenzsuche.js`, `akNetflixGrenzeSchritt`; Voraussetzung wie bisher: Deutsch bildet einen zusammenhängenden Anfang, zwischen zwei deutschen Messungen gilt Deutsch):
1. Erste und letzte Folge messen. Beide deutsch → alles deutsch (unverändert). Erste nicht deutsch → wie heute (die Suche gilt nur für „erste deutsch, letzte nicht“).
2. Das Ende jeder früheren Staffel, von hinten nach vorn. Das erste deutsche Ende ist die untere Grenze L.
3. Nach jedem deutschen Treffer x zuerst x+1: nicht deutsch → Grenze x, fertig. Deutsch → L = x+1, weiter mit der Mitte von (L, U); x+1 nach einem x+1-Treffer entfällt.
4. Ohne deutsches Staffelende (auch bei einer Staffel): Mitte von (Folge 1, U). War die Mitte nicht deutsch und nur Folge 1 ist deutsch, zuerst Folge 2.
5. Ende, sobald U = L+1. Messungen: Staffeln + log2(Folgen), nie alle.

Gerechnet wird mit Plätzen in der Liste, nicht mit Nummern: Netflix lässt Nummern aus (Black Clover hat keine 103). Die Staffelgrenzen kommen aus `seasonId` der Folgen. Mehrere Staffeln in einer Liste gibt es beim Knopf „Alle Folgen anzeigen“; im Sammeldurchgang läuft jede Staffel für sich, dort halbiert die Suche innerhalb der Staffel.

**Beispiel Black Clover** (Netflix 80238012; S1 1–51, S2 52–102, S3 104–155, S4 156–171; 170 Folgen, Deutsch bis 155): 171 nicht, 1 deutsch (Randprobe, wie vorher), Ende S3 (155) deutsch, S4F1 (156) nicht → Grenze 155, **4 statt 170 Messungen**. Notiz: „Grenze gemessen: S3F52 Deutsch, S4F1 ohne“ (Staffel nach Reihenfolge der Liste, Folge nach Platz in der Staffel; die Umrechnung auf unsere Nummern macht der Bau).

**Meldung:** über `randMelden` (Stapel, Tageslimit, Abbruch), fünfter Parameter `grenze` für die Notiz. Gemessene Folgen gehen als gemessen raus (je Befund eine Gruppe), die Bereiche dazwischen als angenommen („ANGENOMMEN aus Grenzsuche — Grenze gemessen: …“) mit dem Befund der Messung an der Grenze. Der Knopf sagt „✓ Grenze gemessen: … · n geprüft, m angenommen“.

**Rückfall:** Läuft eine Messung nicht zu Ende (keine Tonspur, fremde Reihe) oder widersprechen sich die Messungen, gilt der alte Weg (Volllauf im Sammeldurchgang, Grenzfeld von Hand); der Grund steht im Protokoll (`grenzsuche-rueckfall`, Erfolg: `grenzsuche` mit Messzahl). Abbruch durch Daniel oder Störung: nichts gemeldet, kein Rückfall. Nur Netflix. Test: `netflix-grenzsuche.test.cjs` (Fälle a–f, jede Grenze 1–169 in höchstens 16 Messungen), `netflix-gemeldet.test.cjs` (Sammeldurchgang und Handstart mit Folge 8 ohne Tonspur als Rückfall).
