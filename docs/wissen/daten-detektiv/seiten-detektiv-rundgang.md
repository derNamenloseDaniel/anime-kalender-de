## Seiten-Detektiv: Rundgang durch die Seite, DD-33 bis DD-43 (22.12.2026)

Auftrag: Issue 7764, Abschnitt 13. Die gebaute Seite im Browser durchgesehen (Woche, Saison, Datenbank, Suche, News, Abo, Titelpanel mit Disc-Reiter), jeden Verdacht über den ganzen Bestand gerechnet. Grundlagen und tägliche Ausführung: [seiten-detektiv.md](seiten-detektiv.md). Am Bestand und an der Oberfläche wurde hier nichts behoben.

Regeln: `tools/daten-detektiv/regeln-seite-datenbank.ts` (33–36, 40), `regeln-seite-panel.ts` (37–39, 41), `regeln-seite-abo.ts` (42, 43); gemeinsame Rechnung `seite-sicht.ts`; Test `tools/daten-detektiv-regeln-rundgang.test.ts`.

**Stand 22.12.2026 (Funde / geprüft) und Ursache im Code:**

- **DD-33** Überschrift gegen Status-Pille der Datenbank: 198 / 2.936. „Schon erschienen“ mit „Termin unbekannt“ (130) oder „TBA“ (67). `titleStatus` (`shared/logic.ts`) nimmt jede angekündigte Neuausgabe als „TBA“ und kennt die deutsche Erstausgabe nicht. Der Statusfilter nutzt dieselbe Funktion.
- **DD-34** Datenbank-Gruppe gegen Kasten: 4 / 2.936. Drei laufende Serien fehlen unter „Läuft jetzt“ (Ursache wie DD-39), „Eris auf Goblinjagd“ ist „Demnächst“ und auf Deutsch da. „Fertig“ ohne Gesamtzahl unter „Läuft jetzt“ zählt nicht (Beyblade X, Fehlalarm der ersten Fassung).
- **DD-35** Kasten „Noch keine deutsche Fassung“ bei Titeln aus der Liste mit deutscher Fassung: 17 / 2.936, fünf mit deutschem Termin (Voltron: sechs DVDs seit 2008). `hatDeutscheSynchro` (`antwort-berechnen.ts`) fragt nicht nach Disc- und Kinoterminen. Bei den zwölf anderen kann auch die Liste falsch sein: an der Quelle prüfen.
- **DD-36** Suche nach dem Namen der Kachel ohne Treffer: 22 / 2.936. `anzeigeName` deutscht ein („Part 2“ → „Teil 2“, „Final Season“ → „Finale Staffel“), `namen()` in `filters.ts` liest den Rohnamen.
- **DD-37** Disc im Kalender an einem anderen Tag als im Disc-Reiter: 6 / 79. `disc-varianten.ts` und `disc-ausgaben.ts` zeigen das Datum des aniSearch-Artikels, nicht das des zugeordneten Termins. Bei Lady Oscar und Digimon Frontier verschwindet so eine Neuausgabe hinter der alten.
- **DD-38** „Erscheint erstmals in deutscher Sprachausgabe“ nach dem „seit“ einer Pille: 7 / 2.383. `erstausgabeAlsNeuigkeit` prüft nur `angebotSeit`, nicht die Termine.
- **DD-39** Kanal-Pille „seit“ vor dem Start beim Anbieter des Kanals: 2 / 2. Der Prime-Termin stammt vom Start mit Untertiteln.
- **DD-40** Kachel nennt DVD (144), TV (11) oder Kino (2), obwohl es einen deutschen Stream gibt: 157 / 1.729. `db-karte.tsx` nimmt das erste Release.
- **DD-41** Pille nennt mehr Folgen als der Kasten: 0 / 1.601.
- **DD-42** Sammelfeed gegen Kalender (Beginn, Zeile, fehlende und überzählige Termine): 0 / 316. Beide entstehen im selben Bau; die Regel fängt einen stehen gebliebenen Feed.
- **DD-43** Gültige Ankündigung in den News gegen den Termin: 0 / 179. Verschobene Termine tragen `ersetzt` und zählen nicht.

**Lehre:** Panel-Regeln rechnen mit `sichtVon(b).panelTitel(t)`, nie mit dem rohen Titel. Das Panel ergänzt die Folgenbereiche um den Wochenplan (`titelMitTerminBereichen`); die erste Fassung ohne den Schritt meldete Ranma ½ Staffel 3 fälschlich („4 von 12“). Einen Fund je neuer Regel im Browser gegenlesen.

**Geprüft und nicht zur Regel gemacht:** Saison-Karte gegen Kasten (0 / 55), Filter nach Anbieter mit nur Untertitel-Weg (0 / 2.451), Jahr der Reihe (0 / 2.944), dieselbe Folge an zwei Tagen (nur Psyren, Ersatztermin). 31 Titel stehen bei der Suche nach ihrem genauen Namen nicht auf Platz 1 (Ghost in the Shell: 8): Reihenfolge, kein Widerspruch.
