## Eine laufende Synchro kommt wöchentlich zurück auf die Prüfliste (26.09.2026, 4.23.2)

Ein Handbeleg „Folge 1–2 deutsch, 3–13 nicht" hat ein Urteil, also fiel der Titel aus der
Prüfliste — und eine Synchro, die wöchentlich erscheint, blieb auf dem Stand dieses einen Tages
stehen. Snowball Earth stand bei Disney+ vom 20.09. an auf 1–2; Daniel sah am 26.09. von selbst
nach: deutsch bis Folge 6. Gemessen am selben Tag steckten vier weitere so fest, am längsten
Kill Blue bei Prime (seit 25.08. „bis Folge 4").

Seitdem legt `laufendeSynchro()` in `tools/verdacht.mjs` jeden jüngsten Beleg erneut vor, der
**vorne deutsch und hinten nicht** ist, sieben Tage nach seinem `checkedAt`. Jede neue Meldung
schiebt die Frist, eine komplette Synchro (letzter Bereich deutsch) beendet sie. Ausgenommen:
japanisches Ende über ein Jahr her — dort ist eine halbe Synchro ein Endzustand. Test:
`tools/verdacht-laufend.test.mjs` in `check:workflows` (über `tools/tests-alle.mjs`).

**Disney+ kannte Wiedervorlagen gar nicht.** `disney.js` zählte jede Meldung aller Zeiten: Eine
wieder vorgelegte Seite zeigte „✓ gemeldet", die Liste „alles gemeldet". Jetzt trägt der
Listeneintrag `seit`, und nur Meldungen ab diesem Tag zählen (`gemeldeteHolen(url, seit)`,
`istErledigt`). Netflix (`zustand: 'erneut'`) und Prime (`?stand=1` des Workers) konnten das
schon.

**Nachtrag 26.09.2026 (4.23.3): Frame-Meldungen brauchen die Überbrückung der sichtbaren Seite.**
Seit dem 24.09.2026 verwirft der Worker `?stand=1` bei einer Meldung nicht mehr, er läuft nach
60 s ab (Lesekontingent). Die Seite überbrückt das mit `frischGemeldet` — aber nur für Meldungen,
die sie selbst abschickt. Die Frames des Prime-Durchgangs melden in eigenen Dokumenten; ihr Titel
blieb deshalb bis zu einer Minute offen, und der Durchgang endete mit „Durchgang fertig“ neben
„1 Prime-Titel zu prüfen“ (Trapped in a Dating Sim S2, Bericht 11:29). Jetzt trägt
`primeFrameErgebnis()` jede erfolgreiche Seite in `frischGemeldet` ein. **Merksatz:** Wer eine
Invalidierung durch eine Frist ersetzt, muss jeden Schreiber an die Überbrückung hängen, nicht nur
den, der gerade vor Augen ist.
