## DD-17: Titel ohne Synchro sind erreichbar; „zurückgezogen“ nur ohne Nachfolger (23.12.2026)

- DD-17 meldete 9 Meldungen mit „Titel gibt es nicht“: alle fünf Titel stehen in `ohne-synchro.json`, das Panel lädt sie nach (`web/src/lib/data.ts`, `ladeTitelBestand`). Die Regel zählt diese Kennungen jetzt mit.
- Beim Nachsehen fiel auf, was keine Regel meldet: 16 von 49 durchgestrichenen News mit „zurückgezogen“ standen unter neuer Release-Kennung unverändert da (Heidi RTL+, Shin-chan Disc). `lib/news-verlauf.ts` liefert solche Vorgänger nicht mehr aus (`terminAussage`: Titel, Anbieter, Tag).
- Offen: Vorgänger, die unter neuer Kennung **verschoben** wurden (Sakamoto Days Disc 04.12. und 11.12., heute Vol. 1 und 2 am 18.12.), stehen weiter als „zurückgezogen“.
