## Prime-Durchgang: `/dp/`-Adressen und tote Artikellinks (25.12.2026)

Anlass (Daniel, 18:45): „Durchgang fertig“, aber Hanasaku Iroha und Arpeggio DC blieben offen. Beide standen mit `https://www.amazon.de/dp/<ASIN>` auf der Liste, so verlinkt Anime2You. `akPrimeHatTitelseite` kannte nur `/detail/` und `/detail?gti=`; der Lauf übersprang sie, ohne es zu sagen.

- **Durchgang:** `/dp/<ASIN>` zählt als Titelseite, der Frame öffnet `/gp/video/detail/<ASIN>`. Was am Ende trotzdem offen und nicht zu öffnen ist, steht im Endbericht (`akPrimeEndeZeilen`). **Regel:** Ein Durchgang endet nie stumm neben offenen Titeln.
- **Listenlink:** `/dp/` startet bei Fortschritt im Konto den Player. Die Prüfliste öffnet über `akPrimeListenAdresse` die Übersicht; Schlüssel und gemeldete Adressen bleiben unverändert.
- **Toter Link im Artikel:** Die Seite aus dem Artikel (`meldungSeite`) war eine Fehlerseite, unsere eigene Adresse (gti aus JustWatch) ungeprüft. „Nicht abrufbar“ hätte den Termin beantwortet, widerlegt und den Kanalweg gestrichen. Jetzt kommt danach die eigene Seite auf die Liste (`seiteZuPruefen` in `tools/prime-faellig.mjs`), und erst wenn auch sie tot ist, gilt der Termin als widerlegt (`shared/anbieter-stand.ts`). Beide zugleich kommen nie: Die eigene kann eine andere Staffel sein (Irregular S2).

Tests: `extension/amazon-durchgang.test.cjs`, `pipeline/check-anbieter-stand.ts`; Mutanten: `tools/mutationen/prime-dp-und-tote-artikelseite.json`.
