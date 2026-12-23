## DD-50: „Verpasst?“ verliert einen Titel, obwohl noch Folgen offen sind (23.12.2026)

**Anlass:** Black Clover, „gesehen bis“ 0 von 170, stand in „Verpasst?“ ganz unten. Nach dem Schritt auf 1 war es verschwunden, 169 Folgen offen.

**Ursache:** „Verpasst?“ las nur Kalendertermine. Black Clover hatte dort einen einzigen, die Disc-Box, und die zählt als eine Nummer. Mit „gesehen bis 1“ galt alles als erledigt. Das Panel rechnet dagegen mit den Wegen (`verfuegbareFolgen`) und nennt 170.

**Fix:** `verfuegbarLautPanel` (`web/src/lib/verpasst-stream.ts`) gibt „Verpasst?“ dieselbe Zahl wie dem Panel. Nennt das Panel mehr Folgen, als gesehen sind, steht der Titel unter „Schon im Katalog“ mit Spanne und Anbietern. Ohne Termin im Kalender kommt weiterhin nichts in den Reiter, sonst stünde jeder Favorit darin.

**„Nur auf Disc oder im TV“** (vorher „Im Fernsehen und im Handel“): nur Titel, die es auf Deutsch in keinem Stream gibt und nie gab. „Früher“ steht in `entfernteStreams`. Stand 23.12.: 43 Titel, vorher 132.

**Regel DD-50** (`tools/daten-detektiv/regeln-seite-verpasst.ts`): Jeder Titel mit Eintrag muss auch bei Stand 1 und bei „eine Folge fehlt noch“ stehen bleiben, und „✓ Gesehen“ muss genau die Zahl des Panels eintragen. Stand 23.12.: 0 von 310, mit dem alten Verhalten 85 von 310.

**Falle beim Nachstellen:** Die Seite nutzt eigene Kennungen (Black Clover 8368, nicht die von AniList). Mit der falschen Nummer zeigt der Reiter „Du hast nichts verpasst“.

**Falle beim Messen:** Der Seiten-Bestand braucht `ladeSeitenBestand` (setzt `jetzt`). Mit `ladeBestand` meldet DD-50 einen Treffer, den es auf der Seite nicht gibt.
