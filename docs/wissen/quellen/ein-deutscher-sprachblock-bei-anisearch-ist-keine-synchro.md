## Ein deutscher Sprachblock bei aniSearch ist keine Synchro — die Marke daneben ist es

aniSearch führt je Werk einen Block pro Sprache, mit Titel, Status, Datum und
Verlag. Der Block „Deutsch" sagt: **es gibt hier eine Veröffentlichung**. Ob sie
synchronisiert oder untertitelt ist, sagt er nicht — und genau daran hängt die
Trennlinie dieses Projekts.

**Die Auskunft steht daneben**, seit jeher, und der Parser liest sie:

    <a href="…?dubbed=en" class="dubbed dubbed-1">
      <span class="dubbed-1-text1">Synchronisiert</span>

Gemessen am 06.09.2026 an den Handbelegen: **917 von 967** Titeln mit belegtem
`dub: true` tragen diese Marke. Sie ist damit das belastbare Signal;
`languages[].language === 'Deutsch'` ist es nicht.

**Was das für den Katalog hinter dem Toggle heißt.** 11.607 Katalogtitel haben
eine aniSearch-Kennung, und keiner davon war je geholt worden — der volle
Durchlauf kostet bei 6 Sekunden Abstand rund 19 Stunden. Drei Stichproben über
zusammen **560 Titel**, die letzte mit der Sortierung „aussichtsreiche zuerst":

| | Zahl |
|---|---|
| deutscher Beschreibungstext | 526 |
| Stream-Angabe | 33 |
| deutscher Sprachblock | 84 |
| **davon mit Synchro-Marke** | **0** |
| Synchro-Marke in **irgendeiner** Sprache | **401** |

Die letzte Zeile ist die Gegenprobe, und ohne sie wäre der Befund wertlos: Der
Detektor arbeitet, er findet 401-mal eine Synchronfassung — nur nie eine
deutsche. Ein „nichts gefunden" ohne diesen Beleg beantwortet nicht, ob
überhaupt gesucht wurde.

Ohne die Marke sähe das nach 84 gefundenen deutschen Fassungen aus. Mit ihr ist
es null, und der Durchlauf wäre 19 Stunden für einen Beschreibungstext.
**Entschieden am 06.09.2026: Er wird nicht gefahren.** Der Schalter
`data:anisearch --katalog` bleibt für den deutschen Text und die Streams
bestehen, ohne Vorrang.

**Und der Befund sagt etwas über den Hauptbestand.** Der Katalog hinter dem
Toggle ist genau die Menge, für die MyDubList keine deutsche Synchro kennt. Für
560 davon widerspricht aniSearch **kein einziges Mal**. Das ist der bisher
beste Beleg dafür, dass die Hauptquelle des Projekts vollständig ist — er ist
nebenbei entstanden, aus einer Messung, die etwas anderes suchte.

**Die allgemeine Form:** Eine Quelle, die auf die Frage des Projekts *fast*
antwortet, ist gefährlicher als eine, die schweigt. „Es gibt eine deutsche
Veröffentlichung" und „es gibt eine deutsche Synchronfassung" sehen in einer
Trefferliste gleich aus, und die Differenz ist genau das, wofür es diese Seite
gibt.
