## Prüfstand: höchstens alle zwei Minuten eine neue Fassung (26.12.2026)

**Anlass:** Am 26.12.2026 gegen 18:30 riss der Lese-Deckel (3,29 von 3,0 Mio. Zeilen). `GET /pruefung` und neue Meldungen bekamen bis 01:00 eine 429; die Netflix-Liste rechnete ohne Stand selbst und zeigte 68 statt 3 offene Titel. Netflix, Prime und Disney+ liefen vorher gleichzeitig durch.

**Gemessen** (`d1-verbrauch.yml`, Läufe 51961138059 um 15:27 und 51983736897 um 18:39): 0,69 → 4,24 Mio. gelesene Zeilen. Größter Posten: `staffelnSeit` (`titelzeile-lesen.ts`) auf `pruefung_titel`, 375 Aufrufe, je 3.554 Zeilen, zusammen 1,33 Mio.

**Ursache:** Jede Fassung aus `ereignisse-buendeln.ts` löst eine frische Berechnung aus. Der Abstand hing nur an der Pause zwischen Meldungen (2 s) und der Höchstfrist (15 s). Meldet ein Durchgang alle paar Sekunden, entsteht fast je Meldung eine Fassung. Die Zeilen je Berechnung wachsen mit den Titeln, die seit dem Listenbau gemeldet wurden: am 04.12. mit 1.818 geschätzt, jetzt das Doppelte.

**Jetzt:** `ABSTAND_MS` = 2 min zwischen zwei Fassungen. Eine einzelne Meldung nach einer Pause wirkt weiter nach 2 s. Im Durchgang gibt es höchstens 30 Fassungen je Stunde (vorher bis 240), und die letzte Meldung einer Serie bekommt immer noch eine Fassung, spätestens nach zwei Minuten. Die Erweiterung zeigt eigene Meldungen ohnehin sofort.

**Ankündigung für die Anzeige:** Die erste Meldung einer Serie sendet `{typ:'pruefung-wartet', ab}` (ms), eine neue Verbindung bekommt `{typ:'verbunden', v, ab}`. Die Laufstatus-App zählt damit bis zum Abruf herunter und weiß, wann ihr Stand aktuell ist. Beides liest keine Zeile aus D1.

**Wer den Verbrauch auslöst:** Nur die Laufstatus-App fragt mit `&v=`. Zwischen 15:27 und 18:37 stieg die Zahl der Berechnungen von höchstens 14 auf 375, davon höchstens 38 ohne `v` (5-Minuten-Cache). Mindestens 1,15 der 4,25 Mio. Zeilen gehen also auf sie zurück.

**Nachprüfen:** nach dem nächsten Durchgang `gh workflow run d1-verbrauch.yml`; `staffelnSeit` soll unter 0,4 Mio. liegen.
