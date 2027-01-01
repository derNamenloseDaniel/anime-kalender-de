## Alte Sperrvermerke der Linkprüfung gegen neuere Meldungen (01.01.2027)

Amazon und Joyn rufen wir seit dem 25.12.2026 nicht mehr selbst ab; ihre Befunde in `data/link-check.json` (404, `region`) stammen von September bis November 2026 und werden nie erneuert. Die Ausnahme „jünger von Hand gesehen“ kannte im Bau nur der erste Filter (`abgangsDatum`). Rund zwanzig spätere Stellen fragen `lautPruefungTot` und hielten die Seite weiter für tot: Ein Weg, der nur aus einer neuen Meldung kommt, blieb weg.

**Regel:** `ohneWiderlegte` (`pipeline/lib/link-befund.ts`) macht einen toten Befund zu `unklar`, sobald jemand genau diese Seite später gesehen hat (`handGesehenAm`, dieselbe Regel wie in `check:tote-adressen`). Sie sitzt in `baueLinkBefunde`, damit alle Lesestellen dasselbe sagen. „Nicht verfügbar“ und eine gesperrte Staffelseite widerlegen nichts.

**Gemessen am 01.01.2027:** 101 tote Seiten, 2 davon widerlegt (Conan-Film 27 bei Joyn, eine Staffelseite von Naruto Shippuden). Beide Titel hatten ihre Wege schon.

**Verdacht, der nicht hielt:** 14 Amazon-Seiten mit `region` und einer Deutsch-Meldung sahen nach zu Unrecht gesperrten Wegen aus. Einzeln nachgesehen sind Usagi Drop, der Date-a-Live-Film, Arifureta 2 und Strike Witches 2 wirklich gesperrt (Meldungen und Prüfungen vom 31.10. bis 13.12.2026), die meisten anderen haben einen zweiten Weg. Offen blieb nur The Dragon Dentist (steht zum Nachsehen in `data/erneut-melden.yaml`). Fairy Tail fehlt, weil seine Meldungen keinem Titel zugeordnet sind, nicht wegen der Sperre. Lehre: Eine Meldung zählt nur für die Seite in `seiten_kennung`, nicht für die Adresse, unter der sie geöffnet wurde.
