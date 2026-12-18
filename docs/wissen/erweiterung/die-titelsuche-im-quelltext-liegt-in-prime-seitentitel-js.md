## Die Titelsuche im Quelltext liegt in `prime-seitentitel.js` (30.11.2026)

- `seitenTitel()` in `amazon.js` (133 → 70 Zeilen) ruft `globalThis.akPrimeTitelAusAuswahlfeld(html, saeubern)` und `akPrimeTitelAusPageTitle(html, saeubern)` aus dem neuen Modul; Reihenfolge der Quellen und Ergebnis unverändert (Vergleich alt gegen neu: 31500 Zustände, 0 Unterschiede, vier Mutanten rot). Tests, die `amazon.js` ganz laden, laden das Modul mit.
