## Prime-Durchgang: Staffelseiten statt Player (25.09.2026, 4.22.7)

„▶ alle durchgehen" gibt es seit 4.22.7 auch in der Prime-Prüfliste. Prime braucht dafür keinen Player: Die Tonspuren stehen auf der Staffelseite, und der Meldeknopf liest sie selbst. Der Durchgang (`primeSchritt()` in `amazon.js`; seit 4.23.0 (Commit 733c3df738) ersetzt durch `primeKoordinieren()` und `frameSchritt()`, siehe unten) klickt den Meldeknopf, sobald er „… melden" anbietet und die Beschriftung 2,5 s stillsteht. Danach lädt er die nächste Staffel als eigene Seite.

Die Staffeln stammen aus `seasons` im Quelltext. Gemessen am 25.09.2026 an Naruto (B07VP6VPVR, öffentliche Seite, ein Abruf): neun Einträge, `seasonId` ist die ASIN der Staffelseite, `seasonLink` ist `/gp/video/detail/<ASIN>?ref_=atv_dp_season_select_sN`. Der Leser gibt sie als `gesehen.seite.staffeln[].kennung` weiter. Auf Staffelseiten, die nicht selbst auf der Liste stehen, erscheint der Knopf über `serieBekannt()`.

Suchaufträge überspringt der Durchgang (seit 31.10.2026 nicht mehr, siehe „Durchgang durch Suchaufträge“); welcher Treffer gemeint ist, entscheidet Daniel. Hängt eine Seite eine Minute, wird sie übersprungen. Das Ende steht im Dialog, der Verlauf im Bericht unter `durchgang`. Zwei Fallen, beide im Sandkasten gefunden (`amazon-durchgang.test.cjs`):

- Nach `location.href = …` läuft der Takt auf der alten Seite weiter, bis der Browser sie verlässt. Ohne Sperre (`primeVerlassen`; 11.12.: entfallen, Commit 733c3df73) sprang der Durchgang zweimal und ließ eine Staffel aus.
- Die Amazon-Sandkästen stellen die Uhr je `setInterval` um 500 ms vor. Ein zusätzliches Intervall ließ in `amazon-uebersicht.test.cjs` die Zeit doppelt so schnell laufen. Der Durchgang taktet deshalb über eine `setTimeout`-Kette.


**Gemessen am ersten echten Lauf (25.09.2026, 4.22.8):** rund 10 s je Staffel, abgelesen an `gemeldet_am` im Briefkasten (Naruto S1–S8 von 15:18:17 bis 15:19:53, danach 45 Bände eines Titels zu je etwa 10 s). Etwa die Hälfte davon waren Wartezeiten des Durchgangs selbst: 2,5 s Ruhe vor dem Klick, 1,2 s bis zum Neuzeichnen, 2,5 s Ruhe danach. Seit 4.22.9 meldet der Meldehandler sein Ergebnis in `letzteMeldung` (Pfad, ok, Zeit), und der Durchgang geht weiter, sobald es da ist. Die Ruhe vor dem Klick beträgt 1 s, der Takt 500 ms. Aufgefallen im selben Lauf: Bände tragen `staffel` 201, 1001 usw. (Amazons `sequenceNumber` als Sortierschlüssel, siehe `staffelAusSeite()`); ob der Zuordner sie über die Rohfolgen richtig legt, zeigt der nächste Bestandslauf.

**Nächster Hebel, gemessen, nicht gebaut (25.09.2026):** Der Rest der 5 s je Staffel ist das Laden der Seite. Die Staffelseite trägt die Tonspuren je Folge schon im Quelltext, auch ohne Anmeldung (Naruto S1, B0CWDYLZ1S, ein Abruf: 19 von 20 Folgen mit `audioTracks`, die zwanzigste kommt über das Nachladen der Folgenabschnitte). Ein Durchgang könnte die Staffelseiten also im Hintergrund abrufen und mit dem Parser aus `amazon-leser.js` lesen, ohne zu navigieren. Offen ist ein PoC: Stimmen die im Hintergrund gelesenen Befunde mit den Meldungen des Knopfs überein, auch bei Bänden (seq 201) und Staffeln über einen Abschnitt hinaus?

**Aufschlüsselung aus der Spur desselben Laufs (Bericht 15:37, letzte 12 Seiten):** Seitenaufruf bis Klick 5,6–10,3 s, bei 40–52 Folgen stets rund 10 s (Amazon lädt die Folgen abschnittsweise nach); Klick bis Weitergehen jedes Mal 4,0 s, davon 3,7 s eigene Wartezeit, die 4.22.9 streicht. Der Knopf selbst zeigte dabei „Staffel 1204", „Staffel 101": Die Nummer kommt bei Bänden aus dem Sortierschlüssel.

**PoC „Staffel im Hintergrund lesen" (25.09.2026, `tools/prime-hintergrund-poc.mjs`):** 31 der 102 Staffelseiten aus Daniels Lauf, ausgewählt nach Grenzfällen (gesperrte Naruto-Staffel 4, Bände mit `seasonNumber` 201/1001 als Sortierschlüssel, Yu-Gi-Oh! mit 40–52 Folgen, Staffeln am Abschnittsrand). Abgerufen ohne Anmeldung, nur `/gp/video/detail` (robots.txt erlaubt; `/gp/video/api` für weitere Abschnitte ist im `*`-Block gesperrt), gelesen mit `ausHydration` aus `amazon-leser.js`, verglichen mit `prime_folge` des Laufs. Zweimal gefahren, keine Sperre.

- **Ton je Folge: 31 von 31 Seiten gleich**, keine einzige abweichende Folge.
- **Folgen: Der Quelltext trägt höchstens 24.** 20 Seiten vollständig, 11 Staffeln mit mehr als 24 Folgen nicht (Rest liegt im zweiten Abschnitt).
- **Signal für „unvollständig": `episodePages` mit mehr als einem Abschnitt (`tokensAus`) trennt 31 von 31 richtig.** `episodeCount` taugt nicht: Naruto S1 nennt 20, hat 19 (der Knopf meldete ebenfalls 19).
- Folgerung: Staffeln mit einem Abschnitt im Hintergrund lesen, größere wie bisher öffnen. Im Lauf vom 25.09. wären das rund 88 von 102 Seiten ohne Navigation gewesen.
