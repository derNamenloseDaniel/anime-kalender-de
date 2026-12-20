### Sendeschema ohne tv.de: gemessen, kein Schema trägt eine Schätzung (20.12.2026)

Auftrag: Free-TV-Termine auf ProSieben MAXX, ProSieben FUN und Disney Channel aus dem bisherigen Sendeschema schätzen (höchstens 14 Tage voraus, `timeEstimated`). Messung an `data/tv-programm.json` plus Git-Historie (19 Commits, 565 `tvde_`-Sendungen in der Vereinigung; fernsehserien.de wird nicht abgerufen, Impressum verlangt Genehmigung).

**Ergebnis: nichts erzeugt.** Jede Sendung jedes Titels liegt ≥ 30 Tage zurück (jüngste 20.11.2026), die Regel „Schema endet nach 21 Tagen ohne belegte Sendung“ greift für alle 16 Titel/Sender-Paare. Dazu ist keines stabil.

| Sender / Titel | Sendungen | Sendetage | max. Folgen/Tag | Anteil in wiederkehrenden Slots (Wochentag+Uhrzeit ≥ 3×) | letzte Sendung |
|---|---|---|---|---|---|
| MAXX Detektiv Conan | 62 | 47 | 3 | 63 % | 20.11. |
| MAXX One Piece | 129 | 51 | 8 | 57 % | 20.11. |
| MAXX Dragonball | 154 | 49 | 12 | 57 % | 20.11. |
| MAXX Dragon Ball Super | 22 | 5 | 10 | 0 % | 27.09. |
| MAXX Gachiakuta | 18 | 6 | 3 | 0 % | 10.10. |
| MAXX Solo Leveling | 17 | 9 | 4 | 0 % | 14.11. |
| MAXX Eyeshield 21 | 39 | 9 | 5 | 54 % | 14.11. |
| MAXX Yashahime | 29 | 29 | 1 | 72 % | 18.11. |
| MAXX Yaiba | 16 | 13 | 3 | 19 % | 20.11. |
| MAXX My Hero Academia | 3 | 3 | 1 | 0 % | 20.11. |
| MAXX Naruto-Filme (2) | je 2 | 2 | 1 | 0 % | 03./10.10. |
| FUN Hell's Paradise | 23 | 12 | 2 | 48 % | 16.11. |
| FUN Dororo | 24 | 12 | 2 | 46 % | 16.11. |
| FUN Akame ga Kill | 1 | 1 | 1 | 0 % | 16.11. |
| Disney Yuna & Stitch | 24 | 8 | 3 | 63 % | 15.11. |

Beste Schemata (Conan Mo–Fr 18:00, One Piece Mo–Fr 18:50, Yashahime Mo–Fr 16:45) folgen nur zu 57–72 %; das Programm wechselt Slot und Folgenzahl je Woche. Datenlage zu dünn für Dragon Ball Super, Gachiakuta, Solo Leveling (Blöcke, keine Wochenregel).

**Vorhandene Wege, nicht neu gebaut:** Regeltermine laufen über `timeSighting` / `pipeline/lib/sichtungsfenster.ts`, Wochentakt über `bestimmeRhythmus()` (`shared/`); beide setzen belegte Sichtungen im Zeitfenster voraus und enden mit dem Beleg. Ein Free-TV-Schätzweg wäre eine neue Entscheidung, nur sinnvoll, wenn eine Quelle wieder Sendungen liefert (Sperre fällt, oder genehmigte Quelle). Dann gilt: Sichtung < 21 Tage, Schema ≥ 90 % Treffer.
