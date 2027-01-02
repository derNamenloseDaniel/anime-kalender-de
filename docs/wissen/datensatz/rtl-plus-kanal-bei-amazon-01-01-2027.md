## RTL+ führt seinen Amazon-Kanal: gemessen und eingetragen (01.01.2027)

`KANAL_ANBIETER` (`shared/kanal-tabelle.ts`) kannte nur Crunchyroll und ADN. Frage vor dem Eintrag: Stimmen RTL+ und die Prime-Seite mit RTL+-Kanal beim deutschen Ton überein? Gemessen an `titles.json` der Seite (01.01.2027, 2948 Titel), Kennungen AniList.

**Ergebnis: 11 unabhängige Paare, 11-mal beide deutsch, kein Widerspruch.** RTL+ steht jetzt in der Tabelle.

- **Bestand:** 53 Titel haben einen Prime-Weg mit RTL+-Kanal, 20 davon auch einen Weg bei RTL+. 15 dieser 20 tragen auf beiden Seiten ein Ja, 5 auf einer Seite keines (1894, 6951, 166240 bei Prime; 2571, 8373 bei RTL+). Kein Prime-Ja dieser 20 war geerbt.
- **Falle:** Alle 15 Ja bei RTL+ stammen aus einem einzigen Satz („RTL+ ist rein deutschsprachig“, Daniel, 23.08.2026: Festlegung, keine Messung). So ein Ja kann nie widersprechen und ist kein eigener Zeuge. Gezählt ist deshalb nur, wo eine Meldung den Film bei RTL+ einzeln mit deutschem Ton nennt.
- **Nicht gezählt:** 3972, 101922 und 142329 (die Seite führt auch Prime selbst, `imPrimeAbo`; ihr Ton sagt nichts über den Kanal) und 145139 (bei RTL+ nur die Festlegung).

| Film | AniList | Ja bei RTL+ | Ja bei Prime (Tonspur der Seite gelesen), 2. Quelle |
|---|---|---|---|
| Naruto: The Movie 2 | 936 | A | 13.10.2026, [Januar](https://www.anime2you.de/news/969274/aniverse-januar-2026-neuzugaenge/) |
| Naruto: The Movie 3 | 2144 | A | 13.10.2026, [Mai](https://www.anime2you.de/news/1005551/aniverse-mai-2026-neuzugaenge/) |
| Naruto Shippuden: The Movie | 2472 | A | 13.10.2026, Mai |
| Naruto Shippuden: Bonds | 4437 | A | 13.10.2026, [Juni](https://www.anime2you.de/news/1016673/aniverse-juni-2026-neuzugaenge/) |
| Naruto Shippuden: Die Erben des Willens des Feuers | 6325 | A | 13.10.2026, Juni |
| Naruto Shippuden: The Lost Tower | 8246 | A | 19.09.2026, Juni |
| Naruto Shippuden: Blood Prison | 10589 | A | 19.09.2026, [Juli](https://www.anime2you.de/news/1025035/aniverse-juli-2026-neuzugaenge/) |
| Road to Ninja | 13667 | A | 19.09.2026, Juli |
| The Last | 16870 | B | 13.10.2026, Mai |
| Boruto: Naruto the Movie | 21220 | B | 13.10.2026, Mai |
| Yu-Gi-Oh! The Dark Side of Dimensions | 21265 | A | 13.10.2026, [September 2024](https://www.anime2you.de/news/823212/aniverse-september-2024-neuzugaenge/) |

A = [Anime2You, 28.04.2026](https://www.anime2you.de/news/1005331/rtl-plus-zwoelf-neue-anime-filme/), B = [Anime2You, 04.05.2026](https://www.anime2you.de/news/1007738/fuenf-anime-neuzugaenge-auf-rtl-plus/). Beide nennen die Filme „mit deutscher Sprachausgabe“, „nicht nur direkt bei RTL+, sondern auch auf dem Prime Video Channel des Anbieters“. Die Monatsmeldungen der 2. Quelle sprechen von Aniverse, dem zweiten Kanal derselben Seite. Magazin-Meldungen sind Aussagen, keine Messung bei RTL+ (RTL+ nennt die Tonspur nirgends).

- **Gegenprobe:** 173 Prime-Belege an 75 Titeln nennen `rtlde` unter den Abos. In allen steht Deutsch unter den Tonspuren.
- **Wirkung des Eintrags allein:** nur Yu-Gi-Oh! Der Film (1894) erbt. Bonds Beyond Time (6951) erbt nicht: JustWatch nennt dort schon Deutsch, und `kanalErbtVomAnbieter` lässt solche Wege aus.
- **Darum zusätzlich der direkte Beleg:** Meldung A nennt beide Filme auf Deutsch, auch im Prime-Kanal. Sie steht als `zweiteQuelle` an den Messungen vom 18.10.2026 (`data/dub-confirmed.yaml`), beide Prime-Wege tragen damit ein eigenes Ja.
- **Offen:** Bezugswege „Amazon Prime (RTL+ Max)“ und Cartoon-Wege mit `kanal: 'RTL+ Max'` (JustWatchs Name desselben Kanals) erben weiter nichts.
