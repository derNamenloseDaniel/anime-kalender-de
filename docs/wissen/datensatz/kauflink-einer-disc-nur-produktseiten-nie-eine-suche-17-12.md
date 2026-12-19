## Kauflink einer Disc: nur Produktseiten, nie eine Suche (17.12.2026)

Daniel, 17.12.2026: nirgends eine Suchadresse. `pipeline/lib/disc-ean.ts`: **Handlink eines anderen Händlers > `amazon.de/dp/<ASIN>` zur
eindeutigen EAN (`data/disc-asin.json`) > ASIN eines Amazon-Handlinks > kein Kauflink**; `kaufwegFuerDiscs` (11-1) entfernt jede
Amazon-Suche. Rest ohne ASIN: `npm run data:disc:asin-offen` → `data/disc-asin-offen.json` (lokal auflösen, amazon.de ist aus der Cloud
gesperrt). Gemessen am Live-Bestand: Disc-Termine 198 EAN- und 63 Namenssuchen → 34 `/dp/`, 237 ohne Link; Titel-Wege 424 → 0.
Vorher (06.11.–17.12.) galt EAN-Suche > Handlink > Namenssuche; die Handlink-Ratsche entfiel.
