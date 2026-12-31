## Prime-Durchgang: drei Seiten offen, auch von verschiedenen Titeln (31.12.2026)

Daniel, 30.12.2026: „wenn für die prime titel kein player geöffnet werden muss, warum wird das überhaupt nacheinander geprüft statt parallel?“

**Vorher:** Drei Seiten zugleich gab es nur für die Staffeln **eines** Titels. Bei einem Film, und bis die Staffelliste einer Serie da war, blieb es bei einer.

**Jetzt:** Freie Plätze gehen sofort an die nächsten Titel, zusammen nie mehr als `PRIME_FRAMES` (3).

- **Stand je Titel:** `lauf` trägt die Felder des vordersten Titels (`titel`, `plan`, `laufend` …), `lauf.neben` die übrigen. `akPrimeTitelVor` holt den Titel nach vorn, zu dem ein Ergebnis gehört. Alle älteren Helfer lesen deshalb unverändert `lauf.titel`. Ein gespeicherter Lauf ohne `neben` läuft weiter.
- **Nie zugleich:** dieselbe Seite, zwei Einträge gleichen Namens, zwei gti-Adressen. Der Auftrag einer gti-Adresse hat im Tab-Speicher einen einzigen Platz (`gtiSprungMerken`); eintragen darf sich nur eine Seite mit `ref_=atv_dl_rdr`, andere Titel daneben stören also nicht.
- **Suchtreffer** laufen weiter einzeln und erst, wenn kein Titel mehr läuft (ein Suchauftrag im Tab-Speicher).

**Falle:** Hilfen des Takts sind `function`-Deklarationen, kein `const`. Auf der Startseite läuft der Takt schon, während `amazon.js` auf eine Kennung wartet; ein `const` weiter unten wirft dort still, und der Durchgang steht. `tools/amazon-startseite-pruefen.cjs` hat genau das gefangen.

Tests: `extension/amazon-durchgang.test.cjs` („Mehrere Titel nebeneinander“), Mutanten `tools/mutationen/prime-durchgang-parallel.json`.
