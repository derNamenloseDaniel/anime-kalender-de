<!-- Fortsetzung von „„▶ alle durchgehen" für Disney+ (4.24.0, 27.09.2026)“ (Teil 2 von 3), Teil 1: alle-durchgehen-fuer-disney-4-24-0-27-09-2026.md -->
### Nachtrag 4.24.2 (28.09.2026): Die Staffelnummer der Seite ist nicht unsere

Disney+ führt „Mission: Yozakura Family" als Staffel 1 (27 Folgen, kein Deutsch) und Staffel 2
(12 Folgen, deutsch); unser Bestand kennt an dieser Adresse nur die zweite, und die Prüfliste
zählt ihre Staffeln als Positionsindex über `titles.json` — also als `nr: 1`. `titelIdFuer()`
buchte deshalb die 27 Folgen der ersten Staffel auf 182578 (Kennungen 8405–8431, verworfen),
während die richtigen zwölf mit `titel_id: null` ankamen. Jetzt zählt die Folgenzahl der Seite
mit (`folgenDerSeite()` aus der Staffelliste des Lesers, Platz 1 = Staffel 1): Sie widerlegt
eine Nummer, die nicht passt, und belegt eine fehlende — aber nur, wenn sie auf beiden Seiten
genau einmal vorkommt; sonst bleibt die Kennung leer, und `fetch-rohfolgen.ts` entscheidet über
Folgentitel und Erstausstrahlung. Ohne Staffelliste der Seite gilt die Nummer allein wie bisher.
`extension/disney-staffeln.test.cjs`.

Zugleich die Adresse: Der Verweis unseres Bestands (`…/entity-ac689bea-…`) leitet auf die
Startseite, die Serie steht unter `…/entity-0113d236-…`. Ein Handbeleg in
`data/dub-confirmed.yaml` nennt sie und belegt dort den deutschen Ton von Staffel 2 —
`09-2-linkpruefung.ts` schreibt die Adresse eines Belegs in den Verweis, die tote fällt damit weg.

### Nachtrag 4.24.1 (28.09.2026): Der Zielmerker galt jeder Seite

Im ersten echten Durchgang leitete Disney+ „Mission: Yozakura Family Season 2" auf die Startseite um
(Dialog „Je nach Standort …"); Daniel öffnete daraufhin von Hand einen anderen Titel, und dessen 25
Folgen wurden unter Yozakura gemeldet (Kennungen 8299–8323, verworfen). Ursache: `letztesZiel()`
galt zehn Minuten für **jede** Seite — ein Fehler, den es schon vor dem Durchgang gab, nur ohne
automatisches Melden. Jetzt `zielFuer()`: eigene Adresse, dazu die erste andere Adresse in 20 s
(Umleitung); nach einer Seite ohne Kennung oder später verbraucht (`disney-ziel.test.cjs`). Der
Durchgang überspringt die Startseite nach 10 s und endet „von Hand übernommen", sobald eine andere
Titelseite offen ist, statt nach drei Minuten weiterzuspringen.

### Nachtrag 4.24.5 (29.09.2026): Der Serientitel kam von der vorigen Seite

Die 25 Netflix-Meldungen auf `netflix.com/title/81788312` („The Dangers in My Heart", F1–F25) trugen
alle den Serientitel **„Shangri-La Frontier"** — von der zuletzt **gespielten** Seite derselben
Sitzung. Auf einer Titelseite entscheidet die Adresse, welche Reihe gemeint ist (`gemeinteReihe()`),
der Leser schickt dort aber weiter die Spuren der vorigen Seite: `stand.serientitel` und
`stand.staffeln` gehörten zu einer anderen Reihe. Die Zuordnung lief ohnehin über die Adresse,
falsch war nur das gespeicherte `titel`-Feld (Anzeige, Diagnose) — und mit ihm die Staffelstruktur.

Neu prüfen beide Meldestellen (Durchgang und Randprobe) inline, ob `stand.reihe` die gemeinte Reihe
ist: Nur dann werden `serientitel`, `staffeln` und `roh.reihe` übernommen — sonst leer statt falsch.
Der Riegel steht inline statt in einem Helfer, weil `melder.js` sonst über die Codegestalt-Grenze
wächst; `netflix-titel-fremde-seite.test.cjs` prüft seinen Wortlaut.

### Nachtrag 4.24.6 (29.09.2026): Ein Film fiel durch den Durchgang

Daniel ließ auf Netflix „▶ alle durchgehen" laufen und lud den Bericht. Die Spur zeigte für
„Chihiros Reise ins Zauberland" (Netflix 60023642): `gesammelt staffeln: []`, dann „Titel fertig,
gemeldet: 0" — der Durchgang tat auf der Filmseite **gar nichts** und hakte den Titel trotzdem ab.
Der Knopf daneben („▶ 1 Folge prüfen") konnte ihn die ganze Zeit.

Ursache: Der Durchgang gruppiert über `DURCHLAUF.alleFolgen` — die vom Leser gesammelten
**Serienfolgen**. Ein Film hat keine Staffelliste; der Leser legt ihn nur in `DURCHLAUF.folgen`.
Jetzt fällt der Durchgang auf `DURCHLAUF.folgen` zurück, wenn `alleFolgen` leer ist und dort genau
ein Film steht. `netflix-film-durchgang.test.cjs`.

**Noch offen (derselbe Bericht):** Die übrigen Titel wurden nur **teilweise** gemeldet (My Hero
Academia 25, The Dangers in My Heart 12), und der Durchgang hakte sie trotzdem als „fertig" ab —
weil eine Staffel ohne neue Meldung als geprüft gilt und die lokale Abhakliste dem Bestand
vorausläuft. Das ist der nächste Schritt.
