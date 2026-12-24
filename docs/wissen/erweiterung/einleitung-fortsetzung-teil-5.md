<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 5 von 14), Teil 1: einleitung-fortsetzung.md -->
**Die Lehre ist nicht die Regel, sondern der Weg dorthin:** Drei Minuten Messung an der echten
Seite hätten das an jedem Punkt des Abends beendet. Der Grund, warum es sie nicht gab, war,
dass die Seite in Daniels angemeldeter Sitzung läuft — also wurde geraten statt gefragt. Wo
eine Messung nur ein Mensch machen kann, wird sie **erbeten**, nicht ersetzt.


**Und ein sprunghafter Fehler ist ein Wettlauf, kein Zustand.** Am 25.08.2026 kostete diese
Verwechslung vier Fassungen: Die Erweiterung zeigte beim Wechsel zwischen Titeln mal die
richtige Folgenzahl, mal die des vorigen. Gesucht wurde jedes Mal im Zustand — ein hängender
Wert, ein zweiter, ein Vergleich, der zweimal dieselbe Quelle abfragte. Jede Erklärung passte zu
den Daten, keine hielt.

Gefunden hat es Daniel durch **Abwarten**: sofort weiterklicken ergab „13 von 24", zwanzig
Sekunden warten „24 von 24". Die noch laufenden Nachlade-Abrufe des vorigen Titels antworteten
nach dem Wechsel, und ihre Daten landeten im frisch geleerten Zählstand des neuen.

**Der Prüfgriff dauert zwei Durchläufe** — dieselbe Handlung einmal so schnell wie möglich,
einmal mit Pause. Unterscheiden sich die Ergebnisse, ist es Timing, und jede Zustandsanalyse
davor war verlorene Zeit.

**Der Fix ist immer derselbe:** Jede asynchrone Antwort trägt mit, wozu sie gehört, und der
Empfänger verwirft Fremdes. Hier ist es `fuerAdresse` an jeder Mitleser-Meldung. Eine überholte
Antwort ist schlimmer als keine — sie sieht aus wie ein Ergebnis.

**Die Kehrseite (16.12.2026): Ein zu strenger Adressvergleich verwirft alles.** Seit F177 (13.12.)
öffnet die Seite Prime-Titel mit `?autoplay=0`. Amazon räumt den Parameter etwa eine Sekunde nach
dem Laden per `replaceState` weg, auch ohne jede Erweiterung. Der Mitleser stempelte seine
Antworten mit der Startadresse samt Parameter, `amazon.js` verglich roh mit der geräumten Adresse
und warf **jede** Antwort als überholt weg: 0 von 7 Folgen, nie Sparmodus, der 500-ms-Takt
arbeitete dauerhaft 412 ms (Spitze 956 ms). Daniel sah es als Prime-Tab mit 100 % CPU, Hover
hakte sekundenlang (Devils' Crest aus „Verpasst?“). Seitdem vergleicht jede Stelle an
`fuerAdresse` nur den Schlüssel `akPrimeAdressSchluessel(…)` (`amazon-knopf-zeichnen.js`); Test
`amazon-autoplay-adresse.test.cjs`.

**Derselbe Fehler mit `?tr=de` (24.12.2026).** Zwei Durchgänge, acht Serien, keine gemeldet: „Tonspuren
nicht gefunden“. Amazon hängt `?tr=de` kurz nach dem Laden **an**; der Schlüssel ließ nur `autoplay` weg.
Gemessen an Blood-C: Startadresse ohne, Adresszeile mit `?tr=de`, der Mitleser hatte zwölf Folgen, der
Empfänger warf sie weg; nach dem Neuladen ging es. Seitdem besteht der Schlüssel einer Titelseite nur aus
**Pfad und Staffel** (`ref_=…_sN`, wie im Leser): Eine Liste bekannter Zusätze läuft Amazon hinterher.

### Der Takt und sein Sparmodus

(Aus dem Kommentar an `taktBremse()` in `amazon.js` hierher verlegt, 16.12.2026.)

**Der Takt hält an, sobald es nichts mehr zu tun gibt.** Gemessen am 25.08.2026 in Daniels
Sitzung: `taktSchnitt: 226 ms` bei einem Takt von 500 ms, die Erweiterung verbrauchte **45 % der
Zeit**, Spitze 417 ms. Der Quelltext einer Prime-Seite ist dabei **2,2 Millionen Zeichen** groß,
nicht die zuvor angenommene knappe Million.

Das ist die Erklärung für „it impacts performance drastically“: Nicht eine teure Einzelstelle,
sondern zwanzig Regex-Läufe über zwei Megabyte, zweimal je Sekunde, **auch wenn längst alles
gelesen ist**.

Ist der Zählstand vollständig, alle Folgen der Staffel liegen vor, ändert weiteres Lesen nichts
mehr. Der Takt geht dann auf vier Sekunden und kehrt sofort zurück, sobald sich Adresse oder
Zählstand ändern. Das ist derselbe Gedanke, den `amazon-leser.js` mit seinem gemächlichen Modus
schon verfolgt.

**Leerlauf-Bremse (16.12.2026):** Der Sparmodus griff nur bei vollständigem Zählstand. Ein Fehler,
der jede Antwort verwirft (`?autoplay=0`, siehe oben), hielt den teuren Takt deshalb endlos am
Laufen. Jetzt spart der Takt auch, wenn `letzterFortschritt` 30 s alt ist (`LEERLAUF_MS`);
Fortschritt, Adress- oder Titelwechsel holen den 500-ms-Takt zurück. Der Diagnosebericht nennt
`leerlauf`. Gemessen am Mutanten mit dem alten rohen Vergleich: Rechenanteil 83 % → 10 %.
Messung und Budget: `node tools/prime-last-messen.mjs <adresse>` (lokal, headless; rot bei Takt
über 50 ms oder ohne Sparmodus nach 40 s). Wer Anbieterlinks oder den Takt ändert, legt die
Messzeilen in den PR (Bauer-Blatt `bauer-code.md`, Prüfer K5c).

