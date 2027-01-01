## Endkasten: gelb nur bei Handarbeit, Bericht nennt den Anbieter (28.12.2026)

- Jeder Diagnosebericht heißt `anime-kalender-<anbieter>-<Zeit>.json` und trägt `anbieter` (`akKontext.berichtLaden`). Alte Namen sucht kein Werkzeug.
- Gruppe „schon gemeldet, wird noch zugeordnet“ (`wartet`): ruhig. Prime nur mit Beleg: Der Briefkasten führt genau die Zielseite und kein Zweig nennt einen anderen Grund (`akPrimeOhneKnopf`). Nachgebessert am selben Abend: Bei 11 Filmen hing der Knopf ohne Versteck-Zweig nicht im Kasten (`weg: null`), der Beleg lag für 11 von 11 vor und zählte nicht. Heißt jetzt `nicht-im-kasten`; `seiteGemeldet` und `text` stehen im Bericht. **Berichtigt am 29.12.2026:** Der Knopf fehlte nicht. Die Melde-Sperre (`melde-sperre.js`) versteckte ihn, ohne ihren Zweig zu nennen (Bericht: `weg: null`, Text „gemeldet ✓“, `seiteGemeldet: true`); sie trägt jetzt `melde-sperre` ein. Neue Versteck-Stellen immer benennen.
- „zurückgestellt“: in der Region gesperrt und Staffeln ohne Folgen. Fehlen nur einzelne Folgen, bleibt es „selbst prüfen“.
- Frame ohne Versand: Zweig (`knopf.dataset.weg`), Haken-Kennung und Zielseite stehen im Bericht unter `durchgang.ende.ohne`.
- Netflix, offen ohne Staffellauf (Sword Art Online: Netflix führt „War of Underworld“ wohl als eine Staffel mit 23 Folgen, wir als zwei Titel mit 12 und 11): `durchgang.ausgaenge[<Kennung>].ohneLauf`.
- Offen: Eine dauerhafte Marke „Staffel ohne Folgen“ bräuchte Worker oder Bau (`ZURUECK_PLATTFORMEN` kennt Prime nicht).
