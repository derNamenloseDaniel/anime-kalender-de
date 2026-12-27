## Prime: eine in der Region gesperrte Staffel wird nicht gesendet (27.12.2026)

Staffelseiten außerhalb der Prüfliste melden „in dieser Region nicht mehr verfügbar“ nicht (`klickBefund`). Der Durchgang führt sie unter
„übersprungen, bleiben offen“, mit dem Link der Staffelseite. Nach Code gelesen: Meldet die Titelseite selbst, führt der Worker den Titel
nicht mehr als Ziel (`fertigSelbst()`), dann besucht der Durchgang die gesperrten Staffeln nicht erneut; ihre alten `dub: true` bleiben.

**Nicht einfach freischalten.** Ein „weg“ für eine Staffel streicht heute den ganzen Prime-Weg eines Titels mit einer Kennung
(Naruto Shippuden, 500 Folgen, viele Staffelseiten):

- `wegGiltGanzerAdresse()` gilt bei einem Titel an der Adresse für die ganze Adresse (`available: false`).
- `belegFuer()` gibt dem einzigen Weg ohne passende Adresse den ersten Beleg nach `vergleicheBelege` (jüngstes Datum, dann Abo vor
  Kanal, dann die meisten geprüften Folgen). Ist das „weg“ jünger als jedes Ja, entfernt `09-2-linkpruefung.ts` den Weg; am selben
  Tag gewinnt ein Ja und der Weg bleibt. Das Ergebnis hängt also an der Reihenfolge der Meldetage.
- Auch 11-7, `maengel-nein`, 09-1-3 und `nebendateien` lesen `available: false` je Titel und Anbieter.

**Was fehlt:** ein Beleg, der sagt „nur diese Staffelseite“, den Einleser und Bau nur für genau diese Adresse auswerten.

**Offen:** Löst die Erweiterung eine Staffelseite über den Serientitel als Prüflisten-Eintrag auf (`listenSchluessel()`), sendet sie das
„weg“ schon heute.
