## Belegte Geschichte je Titel (Issue 7938, 23.12.2026, DRAMAtical Murder)

- **Quelle** `data/titel-geschichte.yaml`, **Ausgabe** `geschichte.json`, erst beim Öffnen eines Panels geladen. Ohne `sources` bricht der Bau ab.
- **Arten** `lief`, `abgang`, `rueckkehr`, `disc`, `messung` sind eigene `GeschichteArt`, keine `NewsArt`: nie in News-Liste, Newsletter, Push, ICS.
- **Reihenfolge** neuestes zuerst; eine Messung mit `widerlegt` steht unter dem widerlegten Eintrag. Die Magazin-Aussage bleibt stehen.
- **Magazin-Arten** stehen immer als „Laut <Magazin> …“ (auch eine Ankündigung vor dem Start); `lief`/`rueckkehr` brauchen ein Zitat, das den Ton nennt.
- **Meldungen:** Belegen `lief`/`abgang` einen früheren Stream, entfallen „Nach N Jahren“ und Disc-Dauer; „Erstmals“ wird „Wieder“ bzw. „Jetzt“ (Feld `frueher`). Wächter DD-56.
- **Abgang** nie als genauer Tag, wenn nur das Bemerken bekannt ist (`spaetestens: true`). Nennt die Quelle nur eine Frist: `etwa: true`, angezeigt „bis etwa Anfang März“.
- **Noch nicht automatisch:** Ableitung aus `verweise-entfernt.json`, Disc-Terminen und `news-historie.json`. Nur „nicht mehr verfügbar“/„nicht mehr im Angebot“ sind Abgänge, „belegtes Nein“ nie.
