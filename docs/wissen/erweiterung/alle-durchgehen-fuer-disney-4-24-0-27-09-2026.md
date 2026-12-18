## „▶ alle durchgehen" für Disney+ (4.24.0, 27.09.2026)

`extension/disney-durchgang.js`, eigene Datei (disney.js lag schon über 800 Zeilen). Disney+ prüft
auf der Titelseite ohnehin alle Folgen ohne Player; der Durchgang navigiert die **sichtbare** Seite
von Titel zu Titel (keine Frames wie bei Prime — Einzelseiten-App mit Anmeldung), wartet auf
`ak-disney-geprueft` ({ url, zuMelden, fehler }), meldet über dieselbe Funktion wie der Klick und geht
nach `ak-disney-gemeldet` ({ ok }) weiter. Lauf im `sessionStorage`, zwei Stunden höchstens; ein Titel
ohne Ergebnis nach drei Minuten (Umleitung, Fehlerseite) wird übersprungen und am Ende genannt —
„nicht da" bleibt Handarbeit. Knopf im Listen-Dialog neben der Überschrift. `disney.js` stellt dafür
`globalThis.AK_DISNEY` bereit (offene Titel, melden, Ziel merken, Ende anzeigen). Sandkasten-Test:
`extension/disney-durchgang.test.cjs`. Am echten Disney+ noch nicht gelaufen (braucht Daniels Anmeldung).

### Drei Melder-Fehler (4.24.12, 08.10.2026)

- **Beantwortete Seiten haben einen Melder.** `offene-disney.js` führt alle Disney+-Adressen, beantwortete mit
  lauter `offen: false` (vorher fehlten sie, auf Naruto Shippuden entstand gar kein Melder). Prüfliste und
  Durchgang zählen nur Einträge mit offener Staffel (`offeneEintraege`), ebenso `pruefstand.mjs` und
  `report-start.ts`. Die Liste wuchs von 1,3 auf 10,9 KB.
- **Gemeldet bleibt erledigt:** `briefkastenHolen` liest zusätzlich das Worker-Feld `gemeldet`
  (auch Übernommenes seit dem Prüfstand); `istErledigt` prüft beides.
- **Die Endanzeige des Durchgangs nennt den Grund** je übersprungenem Titel (seit 13.12.2026 `akDisneyEndeDaten` für den gemeinsamen Endkasten `durchgang-ende.js`).
- Tests: `disney.test.cjs` (Liste, Naruto 53/59/54, `gemeldet`, Endtext).

### Der Weg ohne Klick trägt über die Adresse (28.09.2026)

Die offene Frage aus dem 19.09. lautete: Erkennt die Erweiterung eine Amazon-Seite, die
**nicht** über die Prüfliste geöffnet wurde? Der Verdacht: JustWatch verlinkt über
`watch.amazon.de/detail?gti=…`, und dort steht eine **andere** gti als in der Kopfzeile der
Zielseite — also greift der Auftragsmerker nicht.

Daniel hat es an Air Gear gemessen (JustWatch-Seite, Prime-Angebot, „Bericht laden" im
Amazon-Kasten). Der Bericht
(`anime-kalender-diagnose-2026-09-28T12-08-13-957Z.json`, Version 4.24.2) sagt:

- Adresse: `amazon.de/gp/video/detail/0L8OEXAMVVVVJF4LJA0B8D1BIP?ref_=atv_dl_rdr` — das ist
  **unsere** Adresse für den Titel.
- `zustand.eintrag.titel: null` — der Auftrag fehlt, wie erwartet.
- `seiteGehtUnsAn: true`, `letzteKennung: "…0L8OEXAM…|Air Gear"`, `zaehlstand` mit allen
  **26 Folgen** (je „Deutsch, 日本語").

**Die Erkennung läuft also über die Adresse, nicht über die gti.** Und JustWatchs gti steht
im Quelltext der Seite — `amzn1.dv.gti.4825705e-aa8e-4aee-95d3-82f94649bb23`, Position **25 von
37**; die Kopf-gti ist `66c97aeb…` (Position 0). Die Idee „alle gtis des Hydration-Blocks gegen
die Prüfliste halten" ist damit machbar, aber für diesen Weg nicht nötig.

**Was daraus folgt:** Der „Weg ohne Klick" braucht keinen Umbau. Bleibt die Frage offen, wenn
eine Seite über eine **fremde** Adresse erreicht wird (anderer Anbieter-Link, andere Ausgabe) —
dann ist die gti-Liste der nächste Griff, und die Messung ist dafür die Grundlage.

### Nachtrag 4.24.3 (28.09.2026): Der Durchgangs-Zustand steht oben

Auf der Prime-Startseite meldete Chrome `Uncaught ReferenceError: Cannot access 'primeFrames'
before initialization` (`amazon.js`, `primeKoordinieren`). Ursache war kein Logikfehler, sondern
die **Reihenfolge**: Die Werte des Durchgangs (`PRIME_*`, `IM_FRAME`, `primeFrames`) standen als
`const` erst kurz vor ihren Funktionen — und der `message`-Hörer (Zeile 6783), der die Antworten
der unsichtbaren Frames entgegennimmt, liest `IM_FRAME` und `primeFrames`. Trifft so eine
Nachricht ein, bevor die `const`-Zeile an der Reihe war, liegt der Wert in der „temporal dead
zone": Der Aufbau bricht ab, der Kasten zeichnet halb, und **„▶ alle durchgehen" tut nichts** —
genau das, was Daniel sah („nichts passiert"); auf einer Titelseite ging es, weil dort der
Zustand längst angelegt war.

Die Werte stehen jetzt oben bei den übrigen Zustandswerten des Moduls. Der Sandkasten der
Erweiterung stellt den Block vorne an, und `amazon-durchgang.test.cjs` hält die Reihenfolge mit
einer Zusicherung fest („der Zustand steht vor dem message-Hörer") — sonst wandert er beim
nächsten Umbau zurück und der Fehler kommt wieder.
