<!-- Fortsetzung von „Kein Weg auf eine Datenbank — Videoload über die MagentaTV-Kennung (22.09.2026)“ (Teil 3 von 3), Teil 1: kein-weg-auf-eine-datenbank-videoload-ueber-die-magentatv.md -->
**YouTube-Kaufangebote direkt über die YouTube Data API** (PoC 22.09.2026, 8 Suchen à 100 Einheiten):
Alle 100 „YouTube (über TMDB)"-Pillen sind Filme. `search?type=video&regionCode=DE&q=<deutscher Titel>`
liefert das Kauf-/Leihangebot als Video des Kanals **„YouTube Movies"** mit dem deutschen Titel. 7 von 8
genau (Chihiro, Der Junge und der Reiher, FF VII Advent Children, 5 Centimeters per Second, Nausicaä,
Totto-chan, Kaguya); daneben 371 „Cardcaptor Sakura: The Movie - Die Reise nach Hongkong" nur ähnlich
(YouTube: „Cardcaptor Sakura: The Movie") — nicht übernehmen, Liste zum Nachsehen. Kontingent: 100 Suchen
= ein ganzer Tag (10.000 Einheiten); ein Lauf müsste über mehrere Tage verteilen.
**Messpunkt 22.09.2026 18:28 (Daniel, Bild der Serienseite):** Joyn schreibt an 110 „Noch bis 17:30 online“, an
111 „Noch bis 17:55 online“ — gemeint ist der 23.09., das Sendeende von 130 bzw. 131 (Folge +20). Deckt sich
minutengenau mit der Vorhersage. Die Pille ergänzt seitdem die 19 Folgen vor der ersten sicheren Sichtung
(sonst stand „≈ Fg. 126–129", abrufbar waren 110–129); Probe gegen 17:25/17:31/18:27: 108–127, 109–128, 110–129.
**Gebaut 22.09.2026:** `pipeline/fetch-youtube-kauf.ts` (`npm run data:youtube:kauf`, täglich in „Täglich — alle
Quellen", 30 Suchen) → `data/youtube-kauf.json`; `build.ts` setzt für genaue Treffer die Adresse
`youtube.com/watch?v=<id>`, Zugang „Kauf", ohne „(über TMDB)". Ähnliche Treffer werden festgehalten, nicht verlinkt.
**MOTN für Apple TV/Paramount+ geprüft und verworfen** (22.09.2026, 3 Anfragen): Für die 12 Titel mit „Apple TV
(über TMDB)" bzw. „Paramount+ (über TMDB)" lieferte `/v4/shows/<tmdb>?country=de` bei 1361 (Final Fantasy: Die
Mächte in Dir) nur Netflix und Prime, bei 2418 (Sword of the Stranger) und 2543 (Robin Hood) gar keine
Angebote. MOTN kennt diese Apple-Angebote nicht; die Pillen bleiben „über TMDB". Neu bewerten, wenn MOTN
Apple-Leihangebote für Deutschland führt oder JustWatch diese Titel findet.
