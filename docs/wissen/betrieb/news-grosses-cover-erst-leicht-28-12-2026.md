## News: das große Cover erst leicht, dann scharf (28.12.2026, N192)

Befund: Die große Kachel wechselt mit den Meldungen, und mit ihr das Gewicht ihres Bilds. Für den 14. bis 29.12. nachgerechnet (Auswahl wie im Seitenbau, Beliebtheit und Banner vom 28.12.):

| Tage | Titel | Bild am Handy | KB |
|---|---|---|---|
| 14. bis 17. | Attack on Titan | Cover `w342` | 29 |
| 18. | Sword Art Online | Cover `w342` | 55 |
| 19. und 20. | Demon Slayer: Kimetsu no Yaiba | Cover `w342` | 28 |
| 21. | The Promised Neverland | Cover `w342` | 52 |
| 22. bis 29. | Blue Eye Samurai | Banner `w500` | 25 |

Alle Bilder kommen von TMDB. Schwer sind also nicht die Banner, sondern die Tage ohne Banner: Dann steht das Cover groß da.

**Änderung** (`web/src/lib/news-bild.ts`, `news-aufmacher.tsx`): Ohne Banner lädt am Handy zuerst `w220_and_h330_face` (14 bis 31 KB). Sobald es gezeichnet ist, legt sich `w342` darüber. Mit Banner ändert sich nichts.

- **Warum `w220`:** Der Platz ist 167 bis 178 px breit. Eine Fassung, die ihn in CSS-Pixeln nicht füllt (`w154`), zählt beim größten Element kleiner; das scharfe Bild wäre dann ein neues, späteres.
- **Warum darüber und nicht getauscht:** Beim Tausch der Adresse im selben Bild war der Platz auf langsamer Leitung 280 ms leer.
- **Festes Seitenverhältnis 2:3:** Manche Cover sind breiter, sonst lägen die Fassungen versetzt. Deren Rand ist dafür bis zu 6 % beschnitten.
- **Scheitert das scharfe,** blendet es sich aus. Chrome zeichnete sonst ein kaputtes Bild über das gute.
- **Preis:** An Tagen ohne Banner lädt das Handy beide, 14 bis 31 KB mehr, nach dem größten Bild.

**Nicht gewählt:** nur `w260_and_h390_bestv2` laden (ein Drittel leichter, aber dauerhaft weicher). Das Gewicht beim Seitenbau abfragen (ein Netzabruf im Bau, und TMDB liefert dieselbe Adresse mal als WebP, mal größer).

**Messung** (alter und neuer Bau im Wechsel, ausgeliefert wie live, Lighthouse mobil, Median aus neun):

| Bild | LCP ms |
|---|---|
| schwerster Tag (Cover, 55 KB) | 2771 → 2619 |
| leichtester Tag (Banner, 25 KB) | 2623 → 2619 |

Bei echter Drosselung (1,6 Mbit/s, 150 ms, CPU vierfach, sieben Läufe) steht das große Bild am schwersten Tag nach 2,05 statt 2,26 s. Scharf ist es dort eine Sekunde später als vorher (3,2 statt 2,2 s).
