## Kasten auf Wiedergabeseiten ausgeblendet (4.24.16, 08.10.2026)

Disney+ `/de-de/play/<uuid>` und Netflix `/watch/<id>`: `box.js` setzt `html.ak-im-player`, `melder.css` blendet `.ak-box` aus (nur visuell, Logik läuft weiter). Wechsel ohne Neuladen über `navigation` (`currententrychange`), kein Takt. Ausnahme: Netflix-Durchgang (`html.ak-durchgang`), dort ist der Kasten der Notausgang. Prime erkennt den Player selbst (`amazon.js`, `imPlayer()`). Zusicherung: `box-player.test.cjs`.
