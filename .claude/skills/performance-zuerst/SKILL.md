---
name: performance-zuerst
description: "Bei jeder Änderung an Code, der wiederholt läuft oder große Eingaben liest: Takt, Timer, Observer, Regex, Schleifen, DOM, Netz, Bau/CI. Last selbst finden, messen, beheben; Zahlen in den PR."
---

# Performance zuerst — Last selbst finden, bevor Daniel sie sieht

Daniel, 16.12.2026: „in zukunft solche performance probleme unbedingt vorher selbst finden und beheben, so was darf niemals passieren […] das muss immer ein top prio der bauer sein, an den stellen die sie bearbeiten, neu hinzufügen / entfernen, immer auf performance achten."

**Pflicht an jeder Stelle, die du bearbeitest, hinzufügst oder entfernst:** die Lastklasse unten erkennen, **vorher messen, nachher messen, Zahlen in den PR** (Befehl und Wert, nicht „schneller"). Lastfehler sieht man am Diff nicht; sie zeigen sich erst, wenn ein Takt ohne Fortschritt weiterläuft oder ein Ausdruck echte Eingabegrößen sieht. Deshalb gilt: nicht lesen und hoffen, sondern ausführen.

Dach über [gleicher-effekt-weniger-aufwand](../gleicher-effekt-weniger-aufwand/SKILL.md) (sparsamere Bauweise bei gleichem Ergebnis) und [web-perf](../web-perf/SKILL.md) / [web-best-practice](../web-best-practice/SKILL.md) (Ladezeit, Budgets). Hier steht nur, was fehlte: **was zu fragen ist und womit gemessen wird.** Nichts davon kopieren.

## Lastklassen: Frage und Gegenmittel

| Klasse | Erkennungsfrage | Gegenmittel | Werkzeug |
|---|---|---|---|
| **Takt** (`setInterval`, `setTimeout`-Kette, `requestAnimationFrame`, `MutationObserver`) | Was passiert, wenn der Takt nichts mehr erreicht (Fehler verwirft jede Antwort, Seite ändert sich nicht)? Läuft er dann endlos teuer weiter? Läuft er im verdeckten Tab weiter? | In der Erweiterung `globalThis.akSichtbarerTakt(rumpf, ms, { auchVerdeckt })` statt `setInterval` (ruht verdeckt, außer ein Durchgang läuft); Fortschrittsbremse (Sparmodus nach N s ohne Fortschritt), Abbruchbedingung, Backoff, `disconnect`/`clear…`; Rumpf billig halten (früh aussteigen). | `tools/takt-wache.mjs` (statisch), `tools/leerlauf-tempo.mjs`, `tools/prime-last-messen.mjs` |
| **Regex** mit Rückverfolgung | Wie lange braucht der Ausdruck auf 50 000 Leerzeichen, Ziffern oder Trennern **ohne Treffer**? (`\s+` vor optionalem Rest, `.*` mit Nachlauf, verschachtelte Quantoren.) | Vorher mit `indexOf`/Anker eingrenzen, Zeichenklasse statt `.`, einmal teilen statt rückwärts suchen, Eingabe kappen. | `tools/regex-last.mjs`, `tools/amazon-regex-kosten.js` |
| **Verschachtelte Schleifen** über große Listen | Wie viele Elemente hat jede Liste im Betrieb (Katalog: Tausende)? Ist `A × B` gemeint? | `Map`/`Set` aufbauen, einmal sortieren, früher Abbruch, keine Zwischenliste. | Skill `gleicher-effekt-weniger-aufwand`, `tools/filter-tempo.mjs` |
| **DOM-Abfrage / Layout-Lesen im Takt** | Liest der Takt `offsetHeight`, `getBoundingClientRect`, `innerText` oder fragt `querySelectorAll` bei jedem Durchlauf neu? Schreibt er dazwischen? | Lesen und Schreiben trennen (erst alles lesen), Treffer zwischenspeichern, auf Änderung statt im Takt reagieren, `textContent` statt `innerText`. | `tools/leerlauf-tempo.mjs` (Layouts, Stil-Neuberechnungen), `tools/handy-tempo.mjs` |
| **Speicherwachstum** | Wächst ein Cache, eine Liste, ein Protokoll oder eine Map mit der Laufzeit? Gibt es eine Obergrenze? | Obergrenze (Ringpuffer, LRU, `WeakMap`), Aufräumen beim Wechsel, kein Halten von DOM-Knoten. | Leck-Wache in `tools/leerlauf-tempo.mjs` (Heap nach 20 Ansichtswechseln) |
| **Abrufe** | Feuert die Änderung bei jedem Tastendruck/Takt einen Abruf? Gleiche Anfrage mehrfach? | Entprellen, Cache mit Frist, Abbruch (`AbortController`), gleichzeitige gleiche Abrufe zusammenlegen. | Netzzähler in `tools/tempo-kern.mjs` |
| **Startpfad** | Läuft die Arbeit vor dem ersten sichtbaren Bild oder beim Laden jeder Seite, obwohl sie nur selten gebraucht wird? | Auf Leerlauf/Bedarf verschieben, aufteilen (Code-Splitting), nicht im Hauptstrang parsen. | `tools/handy-tempo.mjs`, Skill `web-perf` |
| **Bau- und CI-Schritte** | Wächst die Laufzeit mit dem Datenbestand? Liest der Schritt alle Dateien, obwohl nur berührte nötig sind? | Pfade filtern (berührte Dateien), Ergebnisse zwischenspeichern, parallel (`tools/arbeiterpool.mjs`); Laufzeit je Werkzeug < 30 s in CI. | Zeit des Laufs messen und nennen |

## Ablauf

1. **Klasse erkennen** (Tabelle): jede neue oder geänderte Zeile, die wiederholt läuft oder große Eingaben sieht. Auch beim **Entfernen**: Fällt dadurch eine Bremse weg?
2. **Vorher messen** mit dem Werkzeug der Klasse (oder einem Wegwerfskript im Scratchpad mit echter Eingabegröße), Wert notieren.
3. **Bauen**, dann **nachher messen** mit demselben Befehl; Mutationsprobe, wo ein Wächter dazugehört (Bremse entfernen → Werkzeug muss rot werden).
4. **Beide Wächter fahren** (laufen in `check:wachen` und in der Vorprüfung von `tools/pr-einreichen.sh`): `node tools/regex-last.mjs`, `node tools/takt-wache.mjs`. Neuer Fund ohne Bremse oder Begründung ist rot; Bestand steht mit Grund in `tools/regex-last-bekannt.json` bzw. `tools/takt-wache-bekannt.json`, ein Takt mit gemessener Unbedenklichkeit trägt `// takt-ok: <Messwert>`. Billig heißt nicht gebremst: Seit 17.12.2026 trägt die Erweiterung keinen `takt-ok` mehr, jeder Takt ruht im verdeckten Tab.
5. **Zahlen in den PR-Text**: Befehl, Wert vorher, Wert nachher. Bestandsfunde, die du nicht selbst behebst (Umbau und Verhaltensänderung bleiben getrennt), als „Folgeauftrag“ nennen, nie stumm lassen.

## Fall 1 (16.12.2026): Prime-Tab 100 % CPU, über 300 MB, Ruckeln

Zwei Ursachen in der Erweiterung, beide nur auf echten angemeldeten Seiten sichtbar:

- **Takt ohne Fortschritt (a):** Die Seite hängte `?autoplay=0` an Prime-Links, Amazon entfernte den Parameter nach dem Laden, `fuerAdresse` verwarf danach jede Antwort als veraltet: 0 von 7 Folgen gelesen, der 500-ms-Takt lief endlos mit ~400 ms Rechenzeit je Takt. Fix: `akPrimeAdressSchluessel` (PR 7023), Leerlauf-Bremse `LEERLAUF_MS` (PR 7027).
- **Regex mit Rückverfolgung (b):** `/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i` in `extension/prime-seitentitel.js` lief auf langen Leerraum-Blöcken ohne Treffer quadratisch: 50 000 Leerzeichen 1,9 s je Aufruf, 82 % der Rechenzeit im Trace. Fix: `staffelAnker` (PR 7032).

Messwerte: vorher 412 ms je Takt, 0/7 gelesen; nachher 11 ms, 7/7; Daniels Gegenprobe: bis 50 % CPU, 400 MB, keine 100-%-Spitzen.

**Lehre:** Keiner der Fehler war am Diff zu sehen. Der eine fiel erst auf, als ein Takt ohne Fortschritt weiterlief, der andere, als ein Regex echte Eingabegrößen sah. Darum fragt man bei jedem Takt „was, wenn er nichts mehr erreicht?“, bei jedem Ausdruck „was, wenn lange Eingabe ohne Treffer?“, und lässt es die Wächter jedes Mal mechanisch tun.

Weitere Fälle hier unten anhängen (Datum, Klasse, Zahlen, Lehre), nicht in die Tabelle.

## Fall 2 (17.12.2026): 14 Takte nur „billig“, keiner ruhte im verdeckten Tab

Nach Fall 1 deckten `// takt-ok`-Kommentare mit gemessener Rechenzeit (≤ 0,24 ms/s) 14 Takte der Erweiterung ab. Billig waren sie, aber sie liefen in jedem Hintergrund-Tab weiter, Adresswächter bis 400 Aufrufe/min, der Stumm-Beobachter bei Netflix 30 000 Prüfungen/min (je eingefügtem Knoten). Fix: Helfer `extension/sichtbarer-takt.js` (`akSichtbarerTakt`), Beobachter trennen sich verdeckt (`box.js`, `netflix-stumm.js`), die Prime-Kette schläft ohne Lauf. Gemessen per Precise Coverage auf nachgebauten Seiten, verdeckt per `document.hidden` in jeder Welt (headless Chromium verdeckt keine Tabs): verdeckt 0/min, sichtbar unverändert.

**Lehre:** `takt-ok` beantwortet „wie teuer je Takt?“, nicht „läuft er, wenn ihn niemand braucht?“. Jeder Dauer-Takt fragt zusätzlich: Wer braucht ihn im verdeckten Tab? Nur ein laufender Durchgang (`auchVerdeckt`).
