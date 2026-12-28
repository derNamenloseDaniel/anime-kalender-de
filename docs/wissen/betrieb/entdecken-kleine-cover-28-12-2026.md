## Entdecken unter 2,5 s: kleine Cover im Mosaik (28.12.2026, N178)

Befund: Live lag „Entdecken“ bei 2664 ms (Lauf 52198379280: 2676, 2646, 2664), News nach dem Teilen der Kopfdatei bei 2692 ms (2692, 2770, 2623). Größtes Bild: ein Cover im Mosaik bzw. das Banner der großen Kachel.

**Was davor steht.** In der Simulation laufen Stylesheet und Start-Bündel nacheinander durch die Leitung der Seite, die Bilder von TMDB gleichzeitig durch eine zweite. Beide teilen sich die Bandbreite: Jedes KB Bild hält das Bündel auf. Zwei Cover zu je 14 KB kosteten „Entdecken“ so mehr als der ganze Kalender im Bündel.

**Änderung.** Das Mosaik nimmt überall die kleinste Größe (`MOSAIK_DICHTE` in `web/src/lib/cover.ts`: `w92` statt `w154`; am Rechner mit einfacher Pixeldichte war es das schon). Es liegt hinter Schleier und Text, der Unterschied ist nur im direkten Vergleich zu sehen. Alle 24 Cover: 285 → 135 KB. Das größte Element ist danach der Absatz der Einleitung, nicht mehr ein Hintergrundbild.

**Messung** (derselbe Rechner, Stände im Wechsel, Lighthouse mobil, Median):

| Stand | Entdecken | News |
|---|---|---|
| Zug | 2691 | 2627 |
| dazu Kalender als eigenes Paket (PR 8462) | 2624 | 2619 |
| dazu kleine Cover | **2248** | 2624 |

Ohne PR 8462: 2629 → 2323 (sieben Läufe). Bei echter Drosselung (1,6 Mbit/s, 150 ms, CPU vierfach, fünf Läufe) steht das größte Element nach 1,73 statt 1,85 s, alle Cover im Bild nach 3,5 statt 4,3 s.

**Nachbau und Live-Seite**

- Cloudflare packt für Chrome mit **zstd** (Stufe 3), nicht mit Brotli: Start-Bündel 153,2 statt 149,7 KB, Stylesheet 20,5 statt 19,5. Der Nachbau nahm bisher Brotli.
- Der heutige Stand liegt im Nachbau nah an der Live-Seite: Entdecken 2683 bis 2691 zu 2664, News 2624 bis 2627 zu 2692 ms. Mit Brotli war es ähnlich (2713 und 2622), die Packung allein erklärt also keinen Abstand.
- News springt in beiden zwischen zwei Stufen (rund 2,62 und 2,77 s). Die 2468 ms aus PR 8443 kamen mit demselben Code nicht wieder, auch nicht mit Brotli Stufe 4 oder 5 oder mit lokalem Bild. Die Ursache ist offen.
- TMDB liefert dasselbe Banner mal als WebP (26 KB), mal größer (48 KB, Live-Lauf 2). Das kostet eine Stufe. Auch je Tag schwankt das Bild der großen Kachel: 17 bis 56 KB.

**Regel:** Ein Gewinn von einer Stufe (150 ms) gilt erst, wenn er in allen Läufen steht und noch einige KB Abstand zur Kante hat. An aufgezeichneten Artefakten (Lighthouse `-G`) lässt sich das nachrechnen, indem man Dateien kleiner rechnet.

**Offen: News.** Nachgerechnet auf dem Stand mit PR 8462 braucht es rund 12 KB weniger im Start-Bündel, dann fallen alle fünf Läufe auf 2,48 s. Kandidat ist die Filter- und Suchrechnung (`filters.ts`, `search.ts`, `wege-filter.ts` samt `shared/logic.ts`): Nur Kalender und Datenbank brauchen sie, `app-ansicht.ts` zieht sie in den Start.

**Verworfen:** das Banner in 454 statt 500 Pixeln. Je nach Bild spart es 4 KB oder gar nichts.

**Datenbank** (nur Befund): live 3260 ms, größtes Bild ein Cover der ersten Reihe.
