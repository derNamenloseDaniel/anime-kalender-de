## Prime-Durchgang in Frames statt per Navigation (25.09.2026, 4.23.0)

Nach dem PoC oben stand der Plan, den Aufbau der Meldung aus dem Klick-Handler zu lösen und Staffeln per Abruf zu lesen. Beim Lesen des Handlers zeigte sich der Preis: Die Meldung entsteht aus zehn Hilfsfunktionen, die alle aus der geöffneten Seite lesen (`gesehen`, `seitenHtml()`, `document.body.innerText`); ein Abrufweg hätte davon eine zweite Fassung gebraucht. Gemessen am selben Tag: Die Staffelseite sendet `x-frame-options: SAMEORIGIN`, lässt sich also in einem Frame von `www.amazon.de` laden. Darin läuft dieselbe Erweiterung mit demselben Knopf.

Seit 4.23.0 steuert die sichtbare Seite nur noch (`primeKoordinieren()`): Der erste Frame eines Titels liefert die Staffelliste, danach laufen bis zu drei Frames gleichzeitig. Im Frame wartet `frameSchritt()` auf den Knopf, klickt und schickt das Ergebnis per `postMessage` zurück. Das Manifest lädt Leser und Melder mit `all_frames`; beide steigen in fremden Frames sofort aus (`window.name !== 'ak-durchgang'`), weil Amazon auch Werbung in Frames einbettet. Staffeln über 24 Folgen lädt der Leser im Frame nach wie auf einer geöffneten Seite. Der Navigationscode (`primeSeiteFertig`, `primeGehe`) ist entfernt (Commit 733c3df738, 4.23.0).

Zwei Fallen beim Einbau, beide in `npm run check:extension` gefunden:

- Die älteren Amazon-Sandkästen kennen kein `window.top`; `window !== window.top` galt dort als Frame. Deshalb prüft die Sperre zuerst, ob `window.top` existiert.
- Dieselben Sandkästen merken sich genau einen `message`-Hörer. Ein zweiter für die Frame-Antworten verdrängte den des Lesers (`amazon-kill-blue.test.cjs`). Die Frame-Antwort läuft jetzt über den bestehenden Hörer.

Offen bis zum ersten echten Lauf: wie schnell drei Frames wirklich sind, und ob Chrome die Frames drosselt, wenn der Tab länger als fünf Minuten im Hintergrund liegt (intensive Timer-Drosselung).

**Erster echter Lauf, 26.09.2026 (Diagnosebericht 07:57):** vier Titel (Monster, Fullmetal Alchemist: Brotherhood, Hunter × Hunter, Shaman King), 21 Seiten, alle „gemeldet“, 07:46:39–07:48:20 UTC — **101 s, knapp 5 s je Seite**, bei drei Frames gleichzeitig. Daniel hatte den Tab dabei im Hintergrund; gedrosselt hat Chrome in diesen zwei Minuten nicht spürbar. Alle vier Adressen standen danach im Briefkasten (`?zaehlen=1`, Feld `gemeldet`).

Trotzdem hielt Daniel den Lauf für hängend, aus zwei Gründen, die beide an der sichtbaren Seite lagen: Der Knopf zeigte die ganze Zeit „⏹ Durchgang läuft · 4 offen“ (die Frames melden in eigenen Dokumenten, die Zahl bewegte sich nie), und nach dem Ende stand an jedem Titel „nur auf diesem Rechner“, weil die Seite den Briefkasten vom Start behielt. Seit 4.23.1 steht am Knopf „⏹ Titel n/m · k Seiten gemeldet“, neu gezeichnet nach jeder Seite, und das Ende holt den Briefkasten erzwungen neu. **Merksatz:** Wer Arbeit in unsichtbare Frames verlegt, muss ihren Fortschritt auf der sichtbaren Seite zeigen — sonst sieht ein laufender Automat aus wie ein stehender.

