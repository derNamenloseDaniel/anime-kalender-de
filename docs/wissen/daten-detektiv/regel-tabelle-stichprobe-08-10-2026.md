## Regel-Tabelle (Stichprobe 08.10.2026)

Zahlen: **Stand 18.12.2026**, Bau b51c8b393 (`npx tsx tools/daten-detektiv.ts --heute 2026-12-18`); Stichprobe 08.10.; DD-07 nicht neu gemessen. Deckung je Regel: [daten-detektiv-deckung.md](../daten-detektiv-deckung.md).

| Regel | Treffer / geprüft (18.12.) | Stichprobe von Hand | Hebel | Empfehlung |
|---|---|---|---|---|
| DD-24 Im Bestand ohne jeden Beleg (B-01) | 19 / 2.941 | 08.10.: 16 / 2.925, 16/16 per Definition echt; Specials/OVAs älterer Serien | 3,0 | weich (Wache) |
| DD-06 Hinter dem Toggle, aber Quelle führt Synchro | 0 / 17.812 | 6/6: Handbeleg `dub: true` Prime (Our Last Crusade S2), aniSearch „d" (Scott Pilgrim hebt ab, Rick and Morty: The Anime, BeyWheelz, Titipo 2), JustWatch de-Ton (FMA 4-koma) | 3,0 | **hart** (Verlust der Kernaussage) |
| DD-01 Datum steigt nicht mit der Folge (B-05) | 0 / 1.024 | 1/1 Lycoris Recoil Folge 6 = 06.08.2022; TV-Sichtungen ausgenommen (Wiederholungen) | 3,0 | **hart** |
| DD-23 Widerlegt, aber Termine | 0 / 1.027 | 08.10.: 0 / 764 | 3,0 | hart |
| DD-02 Release-Folgen > Titel-Folgen | 11 / 641 | 08.10.: 7 / 564, 6/7: 86 bei ADN 23 Folgen auf dem 11-Folgen-Titel, Wolf’s Rain 30/26, Clannad 25/23, Sankarea 13/12, Air Gear in `herkunft` erklärt | 2,6 | weich (hart ab Faktor 2; Bestand: `check-release-folgen-bestand.ts`) |
| DD-13 Film mit mehreren Folgen | 0 / 1.027 | 08.10.: 3 / 764, 2/3: The Last und Boruto bei ProSieben MAXX „2 Folgen" = 2 Sendungen; Steel Ball Run ONA bekannte Ausnahme | 2,0 | **hart** (Film ⇒ `episodeCount ≤ 1`, außer `firstEpisodeNumber`/`herkunft`) |
| DD-16 Disc ohne Produktseite (B-09) | 63 / 271 | 08.10.: 157 / 160, 138 Amazon-Suchen, 19 ohne Kaufweg; 18.12.: 48 bekannt, 15 neu (`--wache`) | 2,0 | weich |
| DD-17 News-Meldung auf verschwundenem Release | 0 / 496 | 8/8: `adn-1423-s1-…` → `auto-116589-adn`, vier Disc-Slugs abgeschnitten (`…-2026-10-1`, `…vorbestimm`) | 2,0 | weich |
| DD-11 „Premiere" Jahre nach der aniSearch-Erstausgabe | 0 / 30 | 13/13: Disney+-Katalogaufnahmen aus `batch-2026.yaml` ohne `dateMeaning` (Yu-Gi-Oh! S4 — S2 und S3 tragen es schon —, Naruto S4, Naruto Shippuden S1, Black Clover S1 …), deutsche Fassung laut aniSearch seit 2003–2023 | 2,0 | weich; Bestand hart: `check-premiere-erstausgabe-bestand.ts` |
| DD-19 Termin ohne Weg zum Anbieter | 0 / 637 | 3/3: 86 (ADN), Kamisama Kiss, Kotesashi-kun (Prime), ohne Weg | 2,0 | weich; hart: `check-termin-ohne-weg-bestand.ts` |
| DD-07 Doppelte Werke | 1 / 23.581 | 1/1: Gantz 384 und Gantz 395 (2nd Stage) tragen beide aniSearch 585 — seit 10.12.2026 kein Treffer mehr: zwei Staffeln derselben Reihe (gleiche `franchiseId`) sind kein Doppel | 2,0 | weich (Wochenwache seit 10.12.2026); hart: `check-doppelte-werke-bestand.ts` |
| DD-08 Ohne Weg, JustWatch kennt de-Ton | 0 / 189 | kein Fund; `check-jw-ton-ohne-weg-bestand` rot bei neuem | 1,5 | weich |
| DD-10 „Läuft" ohne Lebenszeichen > 60 Tage | 4 / 27 | 08.10.: 0 / 37; 18.12.: 4, bekannt | 1,5 | weich |
| DD-03 Weg 404 laut Link-Prüfung | 1 / 1.643 | 08.10.: 0 / 1.284, 870 Wege (CR 672, ADN 139, YouTube 55) kennt `link-check.json` nicht; CR/ADN laufen über ihre Kataloge | 1,5 | weich; hart: `check:tote-adressen` — **17.11.:** zählt Nicht-Netflix-404 und vom Gate gewertete Netflix-404 (`ladeGewerteteBefunde`); Rauschen im Regelnamen. Wache 16.11.: 58 von 79 falsch (CI-404), Bestand 49 → 0 |
| DD-12 Weg „deutsch", Zweitquelle „kein Deutsch" | 0 / 364 | 08.10.: 0 / 270, 16 MotN-Widersprüche durch gemessene Urteile entschieden (Prüfhierarchie karte.md §10) | 1,5 | weich |
| DD-04, DD-14, DD-15, DD-20, DD-21, DD-05, DD-25 | 0 / 0 / 0 / 0 / 0 / 0 / 0 | DD-04: Thunder 3, Blue Box S2 Fehlalarme (vor erster Sichtung), nur Lücken mittendrin; DD-05: keine der 148 Cover-Lücken hat eine Zweitquelle (18.12.: 2); DD-25: keine der 158 Handlungs-Lücken (18.12.: 5); DD-20 18.12.: 0 / 104 | ≤ 1,0 | DD-14/15/21 hart (billig, nie falsch), DD-20 weich, Rest nein |
| DD-22 Folgenzahl AniList ≠ aniSearch-Liste | 39 / 2.050 | 08.10.: 29 / 1.979, 5 geprüft, 0 Fehler bei uns (Wolf’s Rain 30 = 26 + OVA, Hamtaro 296 = Gesamtserie) | 0,6 | nein |
| DD-09 Wochentakt-Abweichung | 62 / 196 | 08.10.: 49 / 151, Bündel/Pausen sind Normalfall | 0,5 | nein (Kennzahl) |
| DD-18 Weg-Felder | 51 / 2.566 | 08.10.: 29 / 2.154, 3 Bereiche über der Folgenzahl echt (B-12), 26 `sharedWith` zählen Titel außerhalb des Bestands | 0,3 | nein |
