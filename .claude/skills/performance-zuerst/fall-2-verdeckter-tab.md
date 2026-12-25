# Fall 2 (17.12.2026): 14 Takte nur „billig“, keiner ruhte im verdeckten Tab

Teil des Skills [performance-zuerst](SKILL.md). Lesen bei jedem Dauer-Takt in `extension/` und bei Messungen im Hintergrund-Tab.

## Befund

Nach Fall 1 deckten `// takt-ok`-Kommentare mit gemessener Rechenzeit (≤ 0,24 ms/s) 14 Takte der Erweiterung ab. Billig waren sie, aber jeder lief im Hintergrund-Tab weiter: Adresswächter bis 400 Aufrufe/min, `leser.js` 240/min, die Prime-Kette 120/min, der Stumm-Beobachter bei Netflix 30 000 Prüfungen/min (eine je eingefügtem Knoten).

## Fix

- Dauer-Takt in der Erweiterung: `globalThis.akSichtbarerTakt(rumpf, ms, { auchVerdeckt })` (`extension/sichtbarer-takt.js`) statt `setInterval`. Verdeckt hält der nächste Schlag den Takt an, beim Sichtbarwerden läuft `rumpf` sofort einmal.
- `auchVerdeckt` nennt den Durchgang des Anbieters: `selbstAn` oder Handlauf (Netflix, siehe Nachtrag), Frame oder `primeLaufLesen()` (Prime), `AK_DISNEY_DURCHGANG.laeuft()` (Disney+); ADN hat keinen. Ein Durchgang beginnt nur per Klick im sichtbaren Tab, ein ruhender Takt verpasst also keinen Anfang.
- Beobachter trennen sich verdeckt (`box.js`, `netflix-stumm.js`) und verbinden sich beim Sichtbarwerden neu; eine `setTimeout`-Kette läuft über `akSichtbareKette` (Prime-Takt in `amazon.js`), die Seitenwelt liest den Durchgang über `akMerkerDa(name)` aus dem `sessionStorage`.
- Ergebnis: verdeckt 0 Aufrufe/min, sichtbar unverändert; `extension/` trägt keinen `takt-ok` mehr.

## Messrezept: Aufrufe je Minute im verdeckten Tab

Headless Chromium verdeckt keine Tabs (geprüft 17.12.2026: neuer Tab nach vorn geholt, minimiertes Fenster unter Xvfb, `visibilityState` bleibt `visible`). So geht es:

1. Erweiterung per `launchPersistentContext` laden, Seite per `route` aus festem HTML beantworten.
2. CDP: `Runtime.enable` (sammelt jede Welt, auch die Isolated World der Erweiterung), `Profiler.startPreciseCoverage({ callCount: true, detailed: false })`.
3. Verdecken: in jeder Welt per `Runtime.evaluate` `document.hidden`/`visibilityState` überschreiben, dann `visibilitychange` auslösen.
4. `Profiler.takePreciseCoverage` vor und nach jeder Phase: Aufrufe je Funktion (Datei, Name, Zeile).

Chromes eigene Drosselung verdeckter Tabs bildet das nicht ab; gezählt wird, was die Erweiterung selbst tut.

## Fallen beim Einbau

- Der Helfer steht im Manifest vor jeder nutzenden Datei, auch in der Seitenwelt (`leser.js`, `amazon-leser.js`). Sandkasten-Tests bekommen ihn über `extension/test-kontext.cjs`; Werkzeuge mit eigener Dateiliste (`tools/amazon-startseite-pruefen.cjs`, `tools/melder-leiste-pruefen.cjs`) tragen ihn selbst.
- In `amazon.js` läuft vor dem Warten auf eine Kennung schon Code (`tools/amazon-tdz-pruefen.cjs`): Schlafzustand und Hörer gehören in den Helfer, nicht in die Datei; das hält auch Überlängen-Dateien klein (`tools/umfang-pruefen.mjs`).
- Im Testgerüst `test-kontext.cjs` brach eine Regex-Probe auf den geladenen Code mit `RegExpCompiler Allocation failed` ab (Node 22, nur in einem Sandkasten-Test); `includes` je Name hält.

## Nachtrag 25.12.2026: der Lauf von Hand fehlte

Als „Durchgang“ galt nur der Sammeldurchgang. Netflix' „N Folgen prüfen“ springt aber ebenso durch den Player und braucht `leser.js`: verdeckt kamen 0 Nachrichten, und jede weitere Folge bekam die Tonspur der vorigen gemeldet (`docs/wissen/erweiterung/netflix-tonspur-gehoert-zur-folge-25-12-2026.md`).

- Läuft auf der Seite ein Lauf von Hand, umhüllt `akHandlauf(lauf)` ihn, und jeder Takt, den er braucht, nennt `akHandlaufDa` in `auchVerdeckt`. Gemessen: verdeckt im Handlauf 240 Nachrichten/min, verdeckt ohne Lauf und nach seinem Ende 0/min, sichtbar 240/min.
- Die Marke muss vom Klick bis zum Ende stehen, auch zwischen zwei Staffeln: Ein Takt, der verdeckt einmal ruht, wacht erst beim Sichtbarwerden auf.
- Wer Werte aus einem ruhenden Takt liest, prüft zusätzlich, wozu sie gehören (Kennung mitschicken). Schweigen ist kein Wert.

## Lehre

`takt-ok` beantwortet „wie teuer ist ein Schlag?“, nicht „läuft er, wenn ihn niemand braucht?“. Jeder Dauer-Takt fragt zusätzlich: Wer braucht ihn im verdeckten Tab? Nur ein laufender Durchgang, von selbst oder von Hand; alle Aufrufer der gelesenen Werte suchen, nicht nur den bekannten.
