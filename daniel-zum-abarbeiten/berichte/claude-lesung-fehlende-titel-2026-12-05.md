# Claude-Lesungen: „fehlende“ Titel (F173, Scheibe 5)

Stand 05.12.2026, Basis `origin/zug` (12a04a27). Auftrag: die 29 Einträge der Klasse b („Titel fehlt im Bestand“) aus `claude-lesung-zuordnen-2026-12-05.md` prüfen und echte Lücken als eigene Titel anlegen.

## Ergebnis in einem Satz

**Kein einziger der 29 Titel fehlt.** Alle 29 stehen im Bestand (Klasse a, nur Name oder Ausgabe passt nicht zum Abgleich); echte Lücken (1) Animation mit belegter deutscher Fassung: 0, (2) kein Animationswerk oder Ton nicht deutsch: 0, (3) unklar: 0. Gebaut wurde deshalb **nichts**: kein neuer Titel in `data/eigene-titel.yaml`, keine Codeänderung, keine Patch Note (nichts Sichtbares ändert sich). Bilanz: 0 Titel neu, 0 Termine neu, 0 Wege geändert.

## Messweg

- Bestand durchsucht (`public/data/titles.json` 2.926 Titel, `titles-core.json` 751, `ohne-synchro.json` 17.803, `cartoons.json`, `synonyme.json`, Disc-Index `data/disc-ausgaben.json`, `releases.json`, dazu `grep` über `data/` und `public/data/` ohne Rohordner), je Eintrag mit Namensteil ohne Akzente und Satzzeichen (Skripte im Scratchpad, nicht im Repo).
- Nachbau von `uebernahmeAus` (`pipeline/lib/anime2you-uebernahme.ts`) mit denselben Eingaben wie `termineAusClaude`, aber mit **allen** Titeln (`titles-core` ∪ `titles` ∪ `ohne-synchro`, 20.752 Titel nach Kennung) und der eingecheckten `releases.json` ohne `auto-a2y-*`: 883 Lesungen gelesen, 22 Termine neu, `ohneTitel` 35, `mehrdeutig` 11, `ohneTeil` 24, `schonBelegt` 92.
- Mit nur `titles-core` ∪ `ohne-synchro` (wie die Messung der Scheibe 4): `ohneTitel` 38 statt 35.
- Kennungen ab 10 Mio. (aniSearch) und 5 Mio. (`eigene-titel.yaml`) kamen für keinen der 29 in Frage: jeder hat eine AniList-Kennung oder eine Katalogkennung (Tabelle).

**Abweichung zur Messung der Scheibe 4:** Dort stand „`data/titles.json` gibt es nicht“ und der Bestand bestand aus `titles-core` plus `ohne-synchro`. `public/data/titles.json` existiert (`git ls-files`), und 9 der hier gefundenen Kennungen stehen nur dort (169754, 2571, 136080, 20657, 103276, 1564, 1565, 19291, 97634). Das erklärt diese 9 Fehlmeldungen; für die übrigen 14 Kennungen der Tabelle (unter anderem 13 Einträge, die der Nachbau heute zuordnet) steht der Titel in `titles-core` und trägt den Namen der Lesung. Die Ursache der Differenz bleibt dort ungeklärt (anderer Stand der `public/data` zur Zeit der Scheibe 4 nicht belegt). Ob der echte Bau die volle Titelmenge an `termineAusClaude` gibt, wurde hier nicht nachgelesen; die Zahlen unten gelten für den Nachbau.

## Alle 29 Einträge

Nummern wie im Bericht der Scheibe 4. „Ergebnis“ ist das Ergebnis des Nachbaus oben.

| Nr | Tag | Plattform | Lesung | Klasse | Titel im Bestand (Kennung, Name, Fundort) | Ergebnis |
|---|---|---|---|---|---|---|
| 1 | 2026-12-04 | tv ProSieben MAXX | Detektiv Conan Film 27: Das 1-Million-Dollar-Pentagram | a | 169754 „Detektiv Conan: Das 1-Million-Dollar-Pentagramm“ (MOVIE 2024, nur `titles.json`; „Pentagram“ gegen „Pentagramm“, Zusatz „Film 27“) | Verlust ohneTitel, **Termin fehlt** |
| 2 | 2026-12-11 | tv ProSieben MAXX | My Hero Academia: Two Heroes | a | 100723 „My Hero Academia: Two Heroes“ (`titles-core`) | Termin neu `auto-a2y-100723-tv-prosieben-maxx` |
| 3 | 2026-12-18 | tv ProSieben MAXX | My Hero Academia: Heroes Rising | a | 108553 „My Hero Academia: The Movie - Heroes Rising“ (`titles-core`) | Termin neu `auto-a2y-108553-tv-prosieben-maxx` |
| 11 | 2026-12-13 | tv ZDFneo | Tokyo Godfathers | a | 759 „Tokyo Godfathers“ (`titles-core`) | Termin neu `auto-a2y-759-tv-zdfneo` |
| 12 | 2026-12-25 | tv ProSieben MAXX | Digimon Adventure tri. Chapter 4 – Lost | a | 97734 „Digimon Adventure tri. Chapter 4: Lost“ (`titles-core`) | Termin neu `auto-a2y-97734-tv-prosieben-maxx` |
| 13 | 2026-12-25 | tv ProSieben MAXX | Digimon Adventure tri. Chapter 5 – Coexistence | a | 98402 (`titles-core`) | Termin neu `auto-a2y-98402-tv-prosieben-maxx` |
| 14 | 2026-12-25 | tv ProSieben MAXX | Digimon Adventure tri. Chapter 6 – Our Future | a | 100181 (`titles-core`) | Termin neu `auto-a2y-100181-tv-prosieben-maxx` |
| 15 | 2026-12-25 | tv ProSieben MAXX | Beauty Water | a | 119978 „Beauty Water“ (`titles-core`) | Termin neu `auto-a2y-119978-tv-prosieben-maxx` |
| 20 | 2026-12-15 | rtlplus | Die Biene Maja | a | zwei Titel gleichen Namens: 2571 (TV 1975, 52 Folgen laut Bestand, nur `titles.json`) und 8373 (TV 1982, „The New Adventures of Maya the Honey Bee“, 52 Folgen) | Verlust mehrdeutig, **Termin fehlt** |
| 21 | 2026-12-15 | primevideo | Die Biene Maja | a | wie 20 | Verlust mehrdeutig, **Termin fehlt** |
| 22 | 2026-12-15 | rtlplus | Heidi | a | 2225 „Heidi“ (TV 1974, 52 Folgen, `titles-core`) | Termin neu `auto-a2y-2225-rtlplus` |
| 23 | 2026-12-15 | primevideo | Heidi | a | 2225 | Termin neu `auto-a2y-2225-primevideo` |
| 24 | 2026-12-15 | rtlplus | Wickie und die starken Männer | a | 2836 (TV 1974, 78 Folgen, `titles-core`) | Termin neu `auto-a2y-2836-rtlplus` |
| 25 | 2026-12-15 | primevideo | Wickie und die starken Männer | a | 2836 | Termin neu `auto-a2y-2836-primevideo` |
| 26 | 2026-12-25 | tv ProSieben MAXX | Digimon Adventure tri. Chapter 1 – Reunion | a | 20802 (`titles-core`) | Termin neu `auto-a2y-20802-tv-prosieben-maxx` |
| 27 | 2026-12-25 | tv ProSieben MAXX | Digimon Adventure tri. Chapter 2 – Determination | a | 21500 (`titles-core`) | Termin neu `auto-a2y-21500-tv-prosieben-maxx` |
| 60 | 2027-01-29 | disc | Inazuma Eleven: Team Oger greift an! | a | 9032 „Inazuma Eleven: The Movie - Team Oger greift an“ (`titles-core`); Disc-Index 9032 trägt 2027-01-29 „Inazuma Eleven: The Movie - Team Oger greift an! [Blu-ray]“ | Verlust ohneTitel (Name), **Termin schon da** (Disc-Index) |
| 67 | 2027-02-25 | disc | Berserk – The Eclipse Edition | a | 33 „Berserk“ (1997); Disc-Index 33 trägt 2027-02-25 „Berserk 1997 - Gesamtausgabe: Eclipse Edition [Blu-ray]“ | Verlust ohneTitel (Name), **Termin schon da** |
| 70 | 2026-12-04 | disc | Magia Record | a | 136080 (Finalstaffel; Disc-Index 136080 trägt 2026-12-04 „Magia Record … Staffel 1-3 - Komplettset“; Staffeln 104051, 117002, 136080) | Verlust ohneTitel (Kurzname), **Termin schon da** |
| 80 | 2026-12-04 | disc | Magia Record | a | wie 70 (zweite Lesung desselben Bundles, anderer Artikel) | wie 70 |
| 71 | 2026-12-04 | disc | Saekano | a | Serie 20657 (2015) und 21180 (♭ 2017) und Film 100675 („Finale“, 2019); Bundle „Serie samt Film“, am Tag kein Disc-Eintrag | Verlust ohneTitel (mehrere Titel), **Termin fehlt** |
| 79 | 2026-12-04 | disc | Saekano | a | wie 71 (anderer Artikel) | wie 71 |
| 72 | 2026-12-04 | disc | Fate/Grand Order | a | Filme 103276, 103277, 116756 („Fate/Grand Order: The Movie …“); Lesung „der Fate/Grand Order-Filme“, am Tag kein Disc-Eintrag | Verlust ohneTitel (mehrere Titel), **Termin fehlt** |
| 81 | 2026-12-04 | disc | Fate/Grand Order | a | wie 72 (anderer Artikel) | wie 72 |
| 84 | 2026-12-18 | disc | Pokémon: Gold und Silber (Staffel 3 bis 5) | a | 527 „Pokémon“ (Sammeltitel); Disc-Index 527 trägt 2026-12-18 „Staffel 03-05 - Gold und Silber - Limited Edition“ | Verlust ohneTitel (Name), **Termin am Tag schon da** |
| 85 | 2026-12-18 | disc | Pokémon: Rubin und Saphir (Staffel 6 bis 9) | a | 1564 „Pokémon Advanced Generation“ (nur `titles.json`); Disc-Index 1564: 2027-05-28 (Limited Edition), 2025-08-29, kein 2026-12-18 | Verlust ohneTitel, **Termin fehlt** |
| 86 | 2026-12-18 | disc | Pokémon: Diamant und Perl (Staffel 10 bis 13) | a | 1565 „Pokémon: Diamant & Perl“ (nur `titles.json`); Disc-Index 1565: 2027-06-25 (Limited Edition), 2025-11-28, kein 2026-12-18 | Verlust ohneTitel, **Termin fehlt** |
| 88 | 2026-12-18 | disc | Pokémon: XY (Staffel 17 bis 19) | a | 19291 „Pokémon: Die TV-Serie - XY“ (nur `titles.json`; der Bericht der Scheibe 4 sagte „im Bestand gibt es keinen Titel Pokémon XY“); Disc-Index 19291: 2027-02-26 (Limited Edition), kein 2026-12-18 | Verlust ohneTitel, **Termin fehlt** |
| 89 | 2026-12-18 | disc | Pokémon: Sonne und Mond (Staffel 20 bis 22) | a | 97634 „Pokémon: Die TV-Serie - Sonne & Mond“ (nur `titles.json`); Disc-Index 97634: 2027-03-26 (Limited Edition), kein 2026-12-18 | Verlust ohneTitel, **Termin fehlt** |

Zahlen je Klasse (aus der Tabelle gezählt): a 29, b 0 (echte Lücke), c 0. Der Nachbau ordnet davon heute 13 einem Termin zu (2, 3, 11–15, 22–27), 5 bleiben Verlust, obwohl der Termin schon im Disc-Index steht (60, 67, 70, 80, 84), 11 bleiben Verlust ohne Termin (1, 20, 21, 71, 72, 79, 81, 85, 86, 88, 89).

## Belege der deutschen Fassung (Auszug aus der Claude-Lesung `data/proposals/anime2you-extraktion.json`)

Für die Fernseh- und Streamingzeilen sagt die Lesung „Sprache: Deutsch“, zum Beispiel: „»Beauty Water« Sendezeit: 25. Dezember 2026 um 22:05 Uhr Laufzeit: 85 Minuten Sprache: Deutsch“ (anime2you.de/news/1078075/prosieben-maxx-sechs-anime-filmpremieren/); „»Die Biene Maja« Verfügbar ab: 15. Dezember 2026 Episoden: 104 (komplett) Sprache: Deutsch“ (…/1077491/rtl-plus-drei-anime-klassiker/). Die Disc-Zeilen sagen nur den Tag („… 18.12. DVD“, „Die Veröffentlichung ist jeweils für den 4. Dezember 2026 geplant“); eine Disc ist laut Projektregel selbst der Beleg.

## Offene Punkte (alle Klasse a, nicht Gegenstand dieses PR)

1. **Zuordnung über Kurzname und Mehrdeutigkeit** (Saekano, Fate/Grand Order, Magia Record, Biene Maja, Pokémon-Staffelboxen, Detektiv Conan Film 27, Inazuma/Berserk-Zusätze): ein eigener Abgleich bräuchte je Fall eine Handzuordnung oder eine Regel für „Name ohne Zusatz“; Vorschlag für Scheibe 6. Dabei bleibt „Die Biene Maja“ (2571 oder 8373, jeweils 52 Folgen im Bestand, Lesung nennt 104) ohne weitere Quelle ungeklärt.
2. **Pokémon-Staffelboxen**: Die Lesung nennt sechs DVD-Boxen am 18.12.2026 (Artikel 1066085). Der Disc-Index kennt zu 1564, 1565, 19291 und 97634 nur Limited Editions in 2027. Ob die DVD-Boxen vom 18.12. eigene Ausgaben sind, ist aus den Daten nicht zu entscheiden; ohne belegte Zuordnung kein Termin.
3. **Messung der Scheibe 4** sollte `public/data/titles.json` einbeziehen (siehe Abweichung oben).

Nichts davon wurde gebaut; kein Abruf von anime2you.de oder aniSearch-Seiten, keine Websuche.
