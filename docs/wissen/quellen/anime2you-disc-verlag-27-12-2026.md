## Anime2You: Verlag der Disc aus Überschrift und Vorspann (27.12.2026, N164)

Die Produktlisten tragen den Verlag als Überschrift über der Tabelle („KSM Anime:“), die Monatsübersichten je Karte („AniMoon Publishing · Serie“), Einzelartikel im Vorspann („Der Publisher KSM Anime bringt …“). `pipeline/lib/anime2you-disc-verlag.ts` liest das beim Abruf, merkt es je Artikel in `data/proposals/anime2you-disc-verlage.json` und setzt in Phase 08 `publisher` an automatischen Disc-Terminen ohne Verlag.

- Das Feld `anbieter` der Claude-Lesung taugt nicht: darin stehen auch Shops („polyband-Shop“, „AKIBA PASS SHOP“, „Amazon“).
- Zwei Verlage für dasselbe Produkt oder im selben Vorspann: keiner. Handeinträge bleiben unberührt.
- Nennt der Artikel keinen Verlag, zählt nur ein anderer Artikel, dessen Disc-Lesung denselben Titel am selben Tag führt.
- Neuer Verlag: in `VERLAGE` ergänzen, Schreibweise wie im Bestand.
