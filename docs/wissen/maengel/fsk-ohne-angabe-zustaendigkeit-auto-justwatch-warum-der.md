## FSK ohne Angabe, Zuständigkeit `auto:justwatch`: warum der Automatikweg nicht trägt (26.11.2026, fix/fsk-abdeckung)

Gemessen an `public/data/titles.json` (2.924 Titel, Bau 26.11.2026 21:09) und `data/justwatch-audio.json` (Befunde vom 09.–26.11.2026), ohne Cache. **863 Titel ohne FSK**, davon 310 mit Stream-Weg.

| Stand des JustWatch-Befunds | alle 863 | davon mit Stream-Weg (310) |
|---|---|---|
| `ohneTreffer` (JustWatch kennt das Werk unter der TMDB-Kennung nicht; 378 davon ohne eigene TMDB-Kennung, nur Namenssuche) | 686 | 175 |
| Treffer, aber `ageCertification` leer | 163 | 126 |
| Treffer mit Altersangabe: 12 vom Bau verworfen (Film steht bei mehreren Titeln), 1 übernehmbar (8460) | 13 | 9 |
| ohne Befund | 1 | 0 |
| mit Altersangabe und übernommen | 0 | 0 |

- **Der Code verliert nichts Übernehmbares:** `uebernehmeFskAusJustwatch` an den echten Eingaben ergibt 863 → 862 (nur 8460, Mirai Nikki OVA, JW-Wert 16; im Bau vom 26.11. fehlt er, Grund aus der Cloud nicht ermittelbar, der nächste Bestandsbau zeigt es). Die Ursache liegt in den Daten: JustWatch führt 80 % der offenen Titel gar nicht und 19 % ohne Altersangabe; die Stream-Anbieter der offenen Titel sind Crunchyroll 166, Prime 106, Netflix 52, ADN 29. Die Cloud kann daran nichts ändern (kein Abruf-Cache, JustWatch-Abruf ist ein Tageslauf mit Limit).
- **Stille Pfade (behoben):** Bisher fielen `ohneTreffer`, leere Angabe und geteilter Film ohne Zählung aus der Schleife; der Bau-Log nannte nur „ergänzt/abweichend/verworfen“. Jetzt zählt `setzeFskAusBefunden` jeden Titel ohne Freigabe in genau einen Zähler (`FskJwBilanz`), `fskJwBilanzZeile` schreibt sie samt Kennungen des geteilten Films in den Bau-Log (`pipeline/check-fsk-justwatch-bilanz.ts`).
- **12 verworfene mit Altersangabe:** 10 sind Teile von Filmreihen (Digimon-Filme 3, Code Geass Akito 2, Psycho-Pass Sinners 3, Sailor Moon Eternal 2) — der Wert gilt dem Gesamtwerk, die Verwerfung bleibt. **Zwei sind ein Altfall:** Spycies (163696) und Der Herr der Ringe: Die Schlacht der Rohirrim (185613) teilen die TMDB-Kennung nur mit einem aniSearch-Titel (10014868, 10019566), der im Bestand nicht mehr vorkommt; TMDB führt dort die Freigaben 6 und 12 selbst. **Behoben (26.11.2026, Zweig fix/fsk-filmpartner):** `mehrdeutigeFilmzuordnungen` zählt eine aniSearch-Zeile nicht mit, deren Seite ein anderer Titel derselben Filmgruppe trägt (aniSearch-Brücke); sie kommt nie neben ihrem Träger in den Bestand. Gemessen an `data/tmdb-titles.json`: genau diese zwei der acht Filmgruppen hatten einen Partner außerhalb des Bestands. Wächter `pipeline/check-tmdb-film-zwilling.ts`.
- **Weg zu mehr:** Eine zweite Quelle für Anbieter-Einstufungen (Crunchyroll/Prime tragen eine eigene Altersangabe auf der Titelseite) bräuchte einen Abruf mit Netz; `cr-katalog-de.json` und der ADN-Katalog tragen keine. Quellenlage: `quellen.md`, „Quellenprüfung für die Mängel-Lösungskarte“.
