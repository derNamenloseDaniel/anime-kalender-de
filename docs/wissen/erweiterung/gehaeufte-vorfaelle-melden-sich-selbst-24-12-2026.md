## Gehäufte Vorfälle melden sich selbst (24.12.2026)

Am 23.12.2026 las die Erweiterung bei Prime zwölfmal keine Tonspur. Die Vorfälle standen in `daniel-zum-abarbeiten/listen/17-vorfaelle.md`, gemeldet hat den Fehler aber Daniel: Jeder Abruf überschreibt die Liste, die Häufung über den Tag war nirgends zu sehen.

Seitdem zählt `pipeline/fetch-vorfaelle.ts` jeden Vorfall je Tag, Art und Anbieter in einer eigenen Datei (`ZAEHLER_DATEI` in `pipeline/lib/vorfall-zaehler.ts`, 14 Tage). Die tägliche Wache `tools/briefkasten-wache.mjs` wird rot, wenn dieselbe Art beim selben Anbieter gestern und heute zusammen mindestens dreimal vorkam. `wochenprogramm` und `durchgang-zaehlung` zählen nicht: Sie tragen Hinweise, keine Fehler.

Rückrechnung ab dem 20.11.2026, auf ganze Tage gerechnet: angeschlagen hätte sie am 22., 23. und 24.12. und an keinem anderen Tag; am 16.12. waren es zwei Vorfälle.
