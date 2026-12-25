## Titel an der falschen aniSearch-Seite (25.12.2026, Sekiro: No Defeat)

Anlass: „Sekiro: No Defeat“ stand zweimal hinter dem Schalter: 197620 (AniList, ak 16988) und 10021997 (aniSearch, ak 26241), beide 8 Folgen ab Januar 2027.

**Ursache:** Die ID-Brücke (`data/anime-ids.json`, manami-Projekt) führt 197620 → 20850. AniList hat den Eintrag umgewidmet: Er ist jetzt die Serie (TV, 8 Folgen, 06.01.2027, MAL 65066). 20850 ist der Film (107 min, 04.09.2026, MAL 62312), 21997 die Serie. Weil 197620 schon eine Seite trug, blieb 21997 als eigene Zeile daneben, und der Titel zeigte 107 Minuten Laufzeit.

**Eine Handbindung allein half nicht.** `data/anisearch-ids-hand.yaml` änderte nur die Kennung. Weiter von der alten Seite kamen Laufzeit, Synonyme und Wege (`anisearch.json`), Namen (`anisearch-titel.json`) und die Marke `d/p/c/-` (`anisearch-dubs.json`); die Sammler holten die Seite der Brücke jedes Mal neu. 199448 (Lord of Mysteries Specials) hing so seit dem 06.10. an 20885. Jetzt:

- `pipeline/lib/anisearch-hand.ts`, `anisearch-verworfen.ts`: Ein Abruf einer anderen als der gebundenen Seite zählt nicht (`nurEigeneSeiten`). Die Sammler lesen die Brücke über `geltendeSeiten`.
- `pipeline/lib/anisearch-marke.ts`: Bei Handbindung gilt die Marke der Seite. Ohne das stünde ein gebundener Titel ohne Deutsch nach dem AniList-Abruf im Hauptbestand, bis der Auszug ihn kennt.
- `reihenkopfErsetzen` (`pipeline/bau/anisearch-dubletten.ts`): War die aufgegangene Zeile Kopf ihrer Reihe, führt sie der Titel (18 Titel um Shimajirou hingen an 10018807).
- `pipeline/bau/hand-umleitung.ts`: Die Adresse der aufgegangenen Zeile leitet im selben Bau auf den Titel (`zuAk`), sobald die Ausgabe sie nicht mehr führt. Der Handgriff im Folge-PR entfällt; bei 10021051 (Demons' Crest, 07.11.) war er liegen geblieben.

**Die Klasse, gemessen am Bestand vom 25.12.2026** (Titel mit Seite; Format, Folgen, Jahr oder MAL weicht ab):

| | mit Seite | Angaben zur Seite | weicht ab | falsche Seite |
|---|---|---|---|---|
| Hauptbestand | 2.767 | 2.664 | 226 | 0 |
| hinter dem Schalter | 12.270 | 12.270 | 1.640 | 6 |

Die 103 Titel ohne Angaben sind Teile gebündelter Filmseiten, alle von Hand gebunden. Fast jede Abweichung ist Zählweise: Specials mitgezählt (K-On! 13 gegen 12), Teile gebündelt (Digimon tri.), Bonus gegen OVA, Festival gegen Kinostart. **Eine Abweichung beweist nichts; erst eine andere, passende Seite.**

Falsch und berichtigt: 197620 → 21997, 129770 → 21250, 213712 → 9309, 12657 → 6682, 194872 → 20712, 18601 ohne Seite (8063 gehört 14631). Dazu war eine Streichung selbst falsch: 172976 ↔ 18807 (Shimajirou), der japanische Name steht unter den Synonymen der chinesischen Seite.

Reporter Blues stand als Sammeltitel 6674 (52 Folgen) neben seinen zwei Seiten 3873 und 8939 (je 26). Die eingefrorenen Stammdaten kannten die MAL-Kennung nicht, die aniSearch auf beiden Seiten nennt; mit ihr greift die [Teilungsregel](eine-mal-kennung-mehrere-anisearch-seiten-messung-und-regel.md).

Nennt die neue Seite keine Beziehung, verliert der Titel seine AniList-Reihe (218942): dann `ids:` in `data/reihen-von-hand.yaml`.

Nicht entscheidbar, unverändert: 6124 (Toshishun 1981: Format und Datum sprechen für die Fernsehfassung 20026, die MAL-Kennung für die OVA 6196), 177636, 126167, 139182, 129838 (Clips ohne gemeinsame Merkmale), 199375. Im Hauptbestand strittig, von aniSearch selbst genannt: 10947 und 1335 an 4405.

**Regel „gleicher Name und gleicher Starttag“** (`pipeline/bau/werk-doppelt.ts`): sicher, wenn Format, Folgen und Staffelzählung nicht widersprechen. Gemessen an allen Paaren mit Seite: 3.509 Treffer, davon 3.504 die eingetragene Seite, 2 eine zweite aniSearch-Seite desselben Werks, 2 neu (Kuang Wang 2, Sylvanian Families), 1 deckte die falsche Seite 129770 auf.

**Wächter** (`pipeline/bau/seiten-verdacht.ts`): meldet einen Titel, wenn eine andere Seite passt (gleiche MAL-Kennung, gleicher Name) oder seine Seite die MAL-Kennung eines Titels ohne Seite trägt. Am alten Bestand genau die sechs Fälle, danach keiner. Er warnt im Protokoll, schreibt `data/anisearch-seiten-verdacht.json` und meldet neue Fälle im Posteingang; der Bau läuft weiter ([warum](vertont-vor-dem-start-25-12-2026.md)). Von Hand gebundene Titel gelten als nachgesehen.

**Folge im Namen:** Flavors of Youth (101231) hieß „Flavors of Youth: Liebe in Shanghai“, der Name eines der drei Kurzfilme (Seite 13417). Handname in `data/titel-de.yaml`, wie bei Kishibe Rohan (21778).

Prüfung: `pipeline/check-anisearch-handbindung.ts`, `pipeline/check-anisearch-handbindung-lauf.ts`, `pipeline/check-anisearch-seiten-verdacht.ts`; Mutanten: `tools/mutationen/anisearch-handbindung.json`.
