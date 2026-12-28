## Endkasten: gelb nur bei Handarbeit, Bericht nennt den Anbieter (28.12.2026)

- Jeder Diagnosebericht heißt `anime-kalender-<anbieter>-<Zeit>.json` und trägt `anbieter` (`akKontext.berichtLaden`). Alte Namen sucht kein Werkzeug.
- Gruppe „schon gemeldet, wird noch zugeordnet“ (`wartet`): ruhig. Prime nur mit Beleg: Der Briefkasten führt genau die Zielseite und der Knopf ist deshalb weg (`akPrimeOhneKnopf`).
- „zurückgestellt“: in der Region gesperrt und Staffeln ohne Folgen. Fehlen nur einzelne Folgen, bleibt es „selbst prüfen“.
- Frame ohne Versand: Zweig (`knopf.dataset.weg`), Haken-Kennung und Zielseite stehen im Bericht unter `durchgang.ende.ohne`.
- Netflix, offen ohne Staffellauf (Sword Art Online, Ursache offen): `durchgang.ausgaenge[<Kennung>].ohneLauf`.
- Offen: Eine dauerhafte Marke „Staffel ohne Folgen“ bräuchte Worker oder Bau (`ZURUECK_PLATTFORMEN` kennt Prime nicht).
