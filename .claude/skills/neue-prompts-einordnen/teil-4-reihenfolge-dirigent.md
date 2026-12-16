# Ein neuer Prompt ist eine Einordnung, kein Themenwechsel — Reihenfolge, Dirigent, Abgrenzung

Teil 4 von 4 des Skills `neue-prompts-einordnen`; Einstieg: [SKILL.md](SKILL.md).

## Reihenfolge, wenn mehrere Sachen offen sind

Abgearbeitet wird **nicht** nach Eingang und **nicht** nach Neuheit, sondern:

1. **Kaputtes vor Neuem.** Was falsche Auskunft gibt oder einen Bau blockiert.
2. **Angefangenes vor Angefragtem.** Eine halbe Sache ist wertlos; sie fertig zu
   machen kostet meist weniger als sie wieder aufzunehmen.
3. **Blockierendes vor Blockiertem.** Was andere Punkte freischaltet.
4. **Der Rest nach Nähe zum Projektziel.**

Die Ausnahme von Punkt 2: Wenn die neue Nachricht (Fall A) zeigt, dass die
angefangene Arbeit **am falschen Problem** arbeitet. Dann wird sie nicht
fertiggemacht, sondern verworfen oder umgebaut — und das wird gesagt.

## Als Dirigent: wohin geht der Auftrag? (Daniel, 10.10.2026)

Die vier Schubladen oben stammen aus der Zeit, als ich selbst gebaut habe. Seit die Hauptsitzung delegiert, heißt „laufende Arbeit zu Ende bringen“ fast nie „ich mache es später“. Gemeint ist: Der Auftrag landet an der richtigen Stelle der Agenten-Warteschlange. Daniel erwartet, dass jeder neue Auftrag sofort eingeschätzt und im selben Zug platziert wird. Dazu gehen diese Fragen vor jeder anderen Handlung der Reihe nach durch, und die Antwort steht in der ersten Zeile:

1. **Prio und Dringlichkeit:** Ist etwas kaputt, live oder steht Daniel davor? Oder ist es neu und eigenständig? Wie hoch steht der Auftrag im Vergleich zu den Punkten in „In Arbeit“ und in der Warteschlange (`stand.md`)?
2. **Größe und Risiko:** S/M/L und 0/1/2. Eine Frage beantworte ich sofort selbst, ebenso einen Handgriff (höchstens drei Aufrufe). Alles andere geht an einen Agenten. **Eine Frage, deren Antwort Datenanalyse oder Code-Lesen braucht oder nach einem Fehler aussieht, ist ein Task:** `stand.md`-Zeile, delegieren (Daniel 11.10.2026: „warum steigt die 🇩🇪-Zahl mit dem Toggle“ habe ich selbst über mehrere Dateien ausgemessen; es war ein Zählfehler).
3. **Gibt es einen passenden laufenden Agenten?** Berührt der Auftrag dasselbe Gebiet oder dieselben Dateien wie ein laufender Bauer, bekommt dieser ihn per `SendMessage` als eigenen Commit. Das ist billiger als ein Neustart, belegt keinen Platz und vermeidet Merge-Konflikte. Beispiel 10.10.: Der Sammel-Favoriten-Knopf ging an den Bauer, der in `web/src` gerade den AniList-Import entfernte.
4. **Braucht ein laufender Agent ein Update?** Ändert der Auftrag dessen Ziel, Annahmen oder Dateien, informiere ich ihn sofort per `SendMessage`.
5. **Ist ein Platz frei?** Laufende Agenten zählen (höchstens 5, davon höchstens 2 schwere). Ist ein Platz frei, starte ich sofort einen neuen Agenten. Ist keiner frei, kommt der Auftrag mit Prio als Zeile unter „In Arbeit (Warteschlange)“ in `stand.md` und startet, sobald ein Agent fertig ist. Bei Prio „kritisch“ wird ein weniger wichtiger Agent pausiert.
6. **Eintragen:** `stand.md`-Zeile im selben Zug.

## Was das nicht heißt

- **Kein Ignorieren.** Der Prompt wird sofort gelesen und sofort notiert; nur die
  *Bearbeitung* wartet.
- **Kein Sammeln bis zum Schluss.** Wer drei Aufgaben zusammen bearbeitet,
  liefert wieder nichts. Eine nach der anderen, jede bis zum Commit.
- **Kein Fragen, was zuerst drankommt.** Die Reihenfolge steht oben; sie ist
  meine Entscheidung, nicht seine. Gefragt wird nur, wenn zwei Punkte einander
  widersprechen.
