## Prime: eine in der Region gesperrte Staffel wird nicht gesendet (27.12.2026)

Staffelseiten außerhalb der Prüfliste melden „in dieser Region nicht mehr verfügbar“ nicht (`klickBefund`). Der Durchgang führt sie unter
„übersprungen, bleiben offen“, mit dem Link der Staffelseite; sie kommen in jedem Lauf wieder.

**Nicht einfach freischalten.** Ein „weg“ für eine Staffel streicht heute den ganzen Prime-Weg eines Titels mit einer Kennung
(Naruto Shippuden, 500 Folgen, viele Staffelseiten):

- `wegGiltGanzerAdresse()` gilt bei einem Titel an der Adresse für die ganze Adresse (`available: false`).
- `belegFuer()` gibt dem einzigen Weg ohne passende Adresse den jüngsten Beleg des Titels; ist das die gesperrte Staffel,
  entfernt `09-2-linkpruefung.ts` den Weg.
- Auch 11-7, `maengel-nein`, 09-1-3 und `nebendateien` lesen `available: false` je Titel und Anbieter.

**Was fehlt:** ein Beleg, der sagt „nur diese Staffelseite“, den Einleser und Bau nur für genau diese Adresse auswerten.

**Offen:** Löst die Erweiterung eine Staffelseite über den Serientitel als Prüflisten-Eintrag auf (`listenSchluessel()`), sendet sie das
„weg“ schon heute.
