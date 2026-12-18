## Eine Kachel auf der Seite ist noch keine Folge in Amazons Daten

Lupin III. Part 6 im Crunchyroll-Kanal, Staffel 1 (21.09.2026): Die Seite zeigt „12 Folgen" und
zwölf Kacheln, der Knopf „10 Folgen". Daniels Bericht: Amazons eigene Daten nennen `episodeCount`
10 und liefern zehn Folgen (Nummern 2–5 und 7–12); zu den Kacheln „Das Abenteuer der
Transkontinentalen Eisenbahn" und „Untold Stories" kommt nichts — keine Kennung, keine Tonspuren.
Der Knopf zeigt, worüber er etwas weiß, und das ist richtig so.

Ein erster Fix hatte auf doppelte Nummern in den Daten getippt und über Folgenkennungen gezählt
(4.20.44). Der Bericht widerlegte das beim ersten Blick: Auch die Kennungen waren zehn. Die Zeilen
sind wieder heraus (4.20.45). **Bei einer abweichenden Zahl zuerst den Bericht lesen**
(`zaehlstand.gesamt`, `zaehlstand.nummern` gegen `seite.folgenImDom`), nicht aus dem Bild raten.

### Die Automatik hing nach dem Sprung zum nächsten Titel — `stand` setzt nur der Player (21.09.2026)

Selbsttätiger Durchgang: Beastars geprüft, dann `gehe('/title/80090673')` zu Haikyu!! — und
Stillstand, kein Knopf. Der Bericht (Konsole: `document.dispatchEvent(new CustomEvent('ak-report'))`,
der Kasten ging nicht auf) zeigte `adresse: /title/80090673`, aber `stand.reihe: 81054847` und
eine Folgenliste von Beastars. `stand` kommt nur aus dem Player (`ak-spuren`); auf einer Titelseite
blieb die Reihe der vorigen Seite stehen, und die neue Folgenliste wurde gegen `gemeinteReihe()`
(= Beastars) verglichen und als fremd verworfen. Seitdem vergleicht der Empfänger mit der Kennung
der **Adresse** (`titelDerAdresse()`), und `pfadPruefen` verwirft den alten Stand beim
Titelwechsel — die Folgenliste nur, wenn sie nicht schon zur neuen Seite gehört (`listeFuer`).

Im selben Bericht der zweite Fehler: Die Automatik prüfte bei Beastars die von Netflix
vorausgewählte **Staffel 2**, während Staffel 1 offen war. Drei unserer Staffeln haben je
12 Folgen, der Knopf zeigte „S?". Die Automatik startet seitdem nur bei eindeutiger Staffel und
überspringt den Titel sonst mit Hinweis in der Konsole (`selbstUebersprungen`).

**Zweiter Bericht am selben Abend (4.20.48):** Das Zurücksetzen in `pfadPruefen` hielt nicht — der
Leser schickt auf der Titelseite weiter die Spuren des zuletzt gespielten Players, und Made in Abyss
stand wieder unter Haikyu!!. Seitdem gilt in `gemeinteReihe()` auf einer Titelseite die Adresse vor
`stand.reihe`. Im selben Zug: Der Knopf „abbrechen" verwarf jeden Klick im Lauf („läuft schon") — er
setzt jetzt `DURCHLAUF.abbruch`. Und liegen zwei unserer Titel in einer Netflix-Staffel (Haikyu!!
TO THE TOP: E1–13 und E14–25), gilt die Stichprobe zuerst für den vorderen, der andere folgt im
nächsten Lauf auf derselben Seite — statt 25 Einzelprüfungen (Daniel: „alles durchgehen sollte den
schnellen weg gehen").

**Und ein Lauf gehört einem Tab (4.20.51).** `chrome.storage.local` teilen alle Tabs: Mit dem
Merker „Lauf aktiv" dort sprang ein zweiter Netflix-Tab, in dem Daniel „Heroes" sah, zu Pluto
und meldete (die Meldung selbst war richtig, E1–8 deutsch). Zustand, der zu **einem** Tab gehört,
steht in `sessionStorage` — er übersteht Neuladen und Seitenwechsel, erreicht aber keinen anderen Tab.

### Die Automatik wählt die Staffel im Netflix-Auswahlfeld (22.09.2026, 4.20.53)

Gemessen auf Dr. STONE mit zwei Konsolen-Skripten, die Daniel ausgeführt hat (das erste klickte
blind und schloss mit Escape die Übersicht — Messskripte klicken nur, was vorher gemessen ist):
Auslöser `[data-uia="episode-selector"] button[data-uia="dropdown-toggle"]` mit Text „Staffel 3",
nach dem Klick `ul[data-uia="dropdown-menu"][role=menu]` mit `li[data-uia="dropdown-menu-item"]`,
Text „Staffel 1  (24 Folgen)" … und „Alle Folgen anzeigen". Die Automatik wechselt nur bei Listen
in Netflix-Zählung (`laut: 'anbieter-gerechnet'`), wartet, bis das Feld die Zielstaffel zeigt,
und merkt sich je Titel, welche Staffeln sie schon hatte.
