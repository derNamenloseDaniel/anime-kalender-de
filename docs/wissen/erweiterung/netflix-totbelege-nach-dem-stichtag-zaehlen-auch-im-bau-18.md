## Netflix-Totbelege nach dem Stichtag zählen auch im Bau (18.11.2026)

- PR 4186 stellte nur den Stapel (`meldungen-stapel.ts`) auf den Stichtag um; `ladeHandbelege()` verwarf über `istEinzelneBrowserTotmeldung` weiter jede Durchgang-Totmeldung. Folge: 173 Netflix-Wege trugen einen Beleg „Umleitung auf Startseite“ vom 18.11. und blieben live (gemessen am Datensatz 18.11.: 181 Wege mit solchem Beleg).
- Regel jetzt: Umleitungs-Notiz **und** `checkedAt` später als der Tag von `UMLEITUNG_GILT_AB` (also ab 18.11.) ⇒ Beleg gilt. Belege tragen nur ein Datum: die 11 vom 17.11. (8 Wege, nur sie) bleiben beim Fehltakt. Andere Durchgang-Notizen (404) unverändert.
- Der nächste Bau streicht dadurch ~173 Wege; die Delta-Wache (Massenabgang) schlägt an, das ist erwartet (F144).
