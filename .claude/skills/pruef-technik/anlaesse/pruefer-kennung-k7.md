### pruefer: Kennung K7

- [P65] **K7 Verwerfung ohne Ende-zu-Ende-Wächter (25.10.2026, Crunchyroll-Synchros fehlten):** Fügt ein PR einen Pfad hinzu, der Einträge einer Quelle verwirft (Riegel, altes Nein schlägt neues, Zuordnung scheitert), verlangt der Prüfer einen Wächter, der frische Quelleinträge gegen die Ausgabe hält und Fehlende namentlich meldet; ein Zähler oder eine Liste ohne Leser genügt nicht (Skill `stille-ausfaelle-verhindern`).

### pruefer: Kennung K9

- [P66.1] **K9 Oberfläche:** Worst-Case-Layout (3-Zeilen-Titel, meiste Chips, 360 px, beide Themen) mit Bildern auch für `extension/`, jede feste Höhe ist Befund; globale Typografie: alle Kacheltypen; überlagerte Bedienelemente per `elementFromPoint`; CSS-Reihenfolge im gebauten CSS; Pixelmessung bei Rand/Ring/Schatten; Anzeige und Klick-Handler nehmen dieselbe Bedingung aus derselben Funktion; jede Ansicht der Klasse inkl.
- [P66.2] Handy-Weg; Oberflächen-Tests rendern.
- [P66.3] Jede Beschriftung, die einen Zustand behauptet („✓ gemeldet“, „alles erledigt“), braucht einen Testfall ohne zugrunde liegende Daten (Titel nicht auf der Liste, leere Meldungen) — ein Regex auf den Quelltext ist kein Beleg (Edgerunners 20.10.2026: „✓ 2 Staffeln gemeldet“ seit 4.22.1, 24.09.).
- [P66.4] Jede Meldeart der Erweiterung (Folge, „nein“, „tot“/Umleitung, Suche) braucht den Testfall „gemeldet → Zeile verschwindet aus der Liste, auch nach Neuaufbau/Navigation“, je Anbieter (Netflix/Disney/Prime 21.10.2026: „nein“ ohne Folgennummer war für `?gemeldet=` unsichtbar).
- [P66.5] Der Testfall muss den Schreibpfad ausführen; ein Quelltext-Regex zählt nicht, fehlt er, ist das eine Auflage, kein Hinweis (PR 1734).
- [P66.6] Ein Zustandswechsel (Titel, Ansicht, Filter) wird über alle Wege zum selben Zustand geprüft — Klick, Zurück-Taste, Hash-Adresse, Suche, Teilseite —, je Weg ein Beleg (21.10.2026, Titelwechsel-Fehler: nur ein Weg setzte Scroll und Tab-Titel).
- [P66.7] Bühnen-Mockups mit App-Ausschnitt: Filter in Variante A umlegen, auf B wechseln, neu laden — B muss im Ausgangszustand stehen (26.10.2026, PR 2118: Zellen teilten `localStorage`).
- [P66.8] Ein Verstoß gegen `docs/wissen/design-regeln.md` Abschnitt 13 (Teil 2: Tippfläche, Schrift, Länge, Ruhe, Bilder nach E10) ist ein Befund, außer eine eingetragene Ausnahme belegt ihn.

### pruefer: Kennung K9b

- [P67] **K9b Zuvorkommen statt Reagieren (24.10.2026, Ton im Netflix-Durchgang trotz 4.30.7):** Verspricht ein PR „sofort“ oder „von Anfang an“ (stumm, ausgeblendet, gesperrt), muss ein Test den Aufruf der Seite (`play()`, Setter, Navigation) vor jedem Hörer nachstellen; Hörer-Tests auf Ereignisse beweisen kein Zuvorkommen. Fehlt das, steht die Lücke als offene Browser-Messung im PR, sonst „ändern“.

### pruefer: Kennung K9c

- [P68] **K9c Anzeige und Handlung (24.10.2026, Prime-Regionssperre lag 3 Tage):** Entscheiden Anzeige (Knopftext) und Handlung (Klick, Meldung) über denselben Fall, muss es eine Funktion sein, die beide aufrufen — zwei Formeln sind Befund. Verdrahtung wird durch einen Lauf der Aufrufseite mit Attrappen belegt, nie durch Regex auf den Quelltext.

### pruefer: Kennung K9d

- [P69] **K9d Erreichbar je Breite (24.10.2026, Empfehlungen zurücksetzen):** Verspricht ein PR, eine Funktion sei „erreichbar“, wird je Breite (390, 1024, 1440 px) der Einstiegsweg gemessen, nicht nur die Funktion selbst; ein Knopf nur in der Handy-Leiste hat ab md die Breite 0.

### pruefer: Kennung K9e

- [P70] **K9e Speicher gegen Bestand (29.10.2026, Entdecken verlor Vorschläge bei jedem Bestandsbau):** Speichert ein PR etwas im Browser, das an eine erzeugte Datei gebunden ist (Index, Prüfsumme, Reihenfolge), braucht es einen Test mit zwei Bestandsständen (umsortiert, ein Titel mehr/weniger); fehlt er, ist das eine Auflage. Der Test geht bis in die Ansicht: Jeder wiederhergestellte Zustand muss etwas zeichnen (2326 prüfte nur die Speicherfunktion, live blieb `#/entdecken` nach jedem Datenupdate schwarz, weil die Ansicht für „ergebnis“ eine Sitzung voraussetzte; 29.10.2026).

### pruefer: Kennung K9f

- [P71] **K9f Reihenstaffel gegen Anbieterstaffel (29.10.2026, Rayearth 2026 ohne Termin):** Vergleicht ein PR Staffelnummern zwischen Reihe und Anbieter, braucht es einen Fall mit ganzer Reihe (inkl. `ohne-synchro.json`), in dem beide auseinanderfallen; fehlt er, ist das eine Auflage. Das Feld `angebote` in `data/justwatch-audio.json` mischt die Staffeln, getrennt sind sie nur in `staffeln[].angebote`: ein Bezugsweg für einen Staffeltitel braucht einen Treffer in der eigenen Staffel (Goblin Slayer 101165: der Aniverse-Kanal steht nur unter Staffel 2; 3449).
