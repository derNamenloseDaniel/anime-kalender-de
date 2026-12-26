## Handlung der Cartoons in Gruppendateien (26.12.2026)

- **Wo:** TMDB-Text, Quelle und unser Satz eines Cartoons stehen in `public/data/synopses/c<n>.json` (`n` = Betrag der Kennung modulo 32, `synopsenDatei` in `shared/synopsis-gruppe.ts`), nicht mehr in `cartoons.json`. Die Einträge haben dieselbe Form wie bei Anime (`de`, `deSource`, `satz`).
- **Warum:** `cartoons.json` lädt jeder Besuch der Datenbank, die Handlung liest erst das Panel.
- **Bau:** `lagereCartoonHandlungenAus` (`pipeline/bau/cartoon-handlungen.ts`) läuft nach `ordneCartoonsZuAnime` und vor `gleicheKernAn`. Kern, Woche und Kopfdateien werden danach geschnitten und tragen die Handlung darum auch nicht.
- **Übergang:** Seite und Titelseiten lesen einen Text am Titel weiter, solange der Bestand noch vor diesem Stand gebaut ist.
- **Der Satz ist noch nicht sichtbar:** `panel-synopse.ts` nimmt ihn bei Cartoons heraus.
- **Prüfung gegen Abschreiben:** `check-handlung-satz-bestand.ts` meldet einen Cartoon-Satz zu nah am TMDB-Text im PR als Fehler, im Datenlauf als Warnung. TMDB kann seinen Text jederzeit angleichen, und einen Cartoon stellt der Bestandsbau nicht zurück.
