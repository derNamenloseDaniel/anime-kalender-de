## Frisch als vertont geführt: sofort in den Bestand (24.12.2026, Titel 202282)

Anlass: Lauf 51505192322, Job aniSearch, PR 7985. Der Probebau brach an DD-06 ab: Disney Twisted-Wonderland Season 2 (202282, aniSearch 21008) lag hinter dem Toggle, die Dub-Liste führte ihn seit diesem Morgen mit `d`. Japanischer Start 23.12.2026.

**Ursache:** `ausAnisearchDubs` nimmt Titel aus der Dub-Liste auf, aber nur in `data:fetch` (`pipeline/fetch.ts`, `holeKuratierteNach`). Das läuft einmal täglich im Job `sammeln`, mit der Liste vom Vortag. Probebau und Bestandslauf (`bestand-bauen.yml`) stellen den AniList-Cache nur wieder her und holen nichts. Zwischen neuer Marke und nächstem Abruf fehlt der Titel im Cache, `baueTitel` legt ihn nicht an, `schreibeOhneSynchro` führt ihn aus dem Katalog hinter dem Toggle. Der echte Bau wäre genauso rot geworden.

**Warum es selten auffiel** (Sprünge auf `d` auf main, 20.11. bis 24.12.2026, 9 Titel):

- 6 von `p`: Fünf standen schon im Hauptbestand, 199112 kam über `holeTraegerGeplanterSynchro` hinein und blieb.
- 3 von `-`: 171630 (The One Piece) startet erst 2027 und bleibt zu Recht hinten. 158898 und 167336 haben einen Eintrag in `data/anisearch-eintraege.json`; daraus entsteht eine eigene aniSearch-Zeile, DD-06 nimmt den Titel dann aus.
- 202282 ist der erste ohne Eintrag dort und mit erfolgtem Start.

**Jetzt:** `holeVertonteAusKatalog` (`pipeline/bau/vertont-aus-katalog.ts`) fragt dieselbe Liste wie `data:fetch` und legt Titel mit `d` oder `c` aus dem AniList-Katalog an. Der nächste Abruf ersetzt sie durch den vollen Eintrag. Nicht geholt wird, wessen aniSearch-Seite schon eine eigene Zeile hat, und kein abgerufener Erwachsenentitel. Steht der Start noch aus, legt `verschiebeHinterToggle` ihn zurück. DD-06 ist unverändert.

**Offen:** Kennt AniList nur Monat oder Jahr des Starts, füllt `isoDate` auf den letzten Tag auf und verschiebt hinter den Toggle, `startAussteht` (DD-06) vergleicht den kurzen Wert und hält den Start für erfolgt. Im laufenden Monat wäre das mit `d` ein Bauabbruch. Kein Fall im Bestand vom 24.12.2026.

Prüfung: `pipeline/check-vertont-aus-katalog.ts`, Mutanten: `tools/mutationen/vertont-aus-katalog.json`.
