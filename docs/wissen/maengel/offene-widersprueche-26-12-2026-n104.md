## Offene Widersprüche und Lücken, elf Fälle (26.12.2026, N104)

**Zählfalle wie bei N102:** „folgenzahl-widerspruch 30, staffel-zuordnung 15, adresse-mehrfach 19“ waren alle Registerzeilen ohne Ausnahmen. Offen waren 2, 0 und 0. Die 62 übrigen Zeilen, mit den echten Regeln nachgemessen: kein Widerspruch ohne Grund.

**Geschlossen, Ursache im Bau:**

- **`weg-ohne-adresse` 10018789 My Daemon, 10011124 Miraculous:** `uebernehmeAnbieter` (`pipeline/bau/cartoon-zu-anime.ts`) hängt die Anbieter des umgezogenen Cartoons an, nachdem Schritt `11-2-8` die leeren Adressen gefüllt hat. JustWatch kannte die Seiten. Jetzt läuft `fuelleWegAdressen` für die neuen Wege noch einmal, mit derselben Prüfung auf Staffel, tote Seite, geteilten Film und Handverweis.
- **`folgenzahl-widerspruch` 204011 Psyren:** aniSearch führt 12 Folgen als „vorläufige Schätzung“ (`episodesEstimated`), AniList 10 mit Sendedatum bis zum 28.12.2026. Die Liste zeigte zwei leere Folgen zu viel. `ohneGeschaetzteUeberzahl` (`pipeline/bau/folgen-nummern.ts`) streicht nur leere Zeilen über der Folgenzahl und nie unter der höchsten belegten deutschen Folge.
- **`tv-sichtung-ohne-folge` 5000004 Das letzte Einhorn:** Ein Eigentitel ohne `episodes` galt nicht als Einzelwerk. Ein Film ohne Folgenzahl zählt jetzt als eines (`istEinzelwerk`).
- **`termin-geschaetzt-ohne-weg` 20677 DRAMAtical Murder:** Der Weg fehlt zu Recht, der Handbeleg vom 23.12. nennt nur Japanisch. Die Ausnahme `belegtes-nein` galt bisher nur für sichere Termine. Die Nachmessung steht weiter in `data/erneut-melden.yaml`.

**Geschlossen von Hand:**

- **`folgenzahl-widerspruch` 154147 Heartful Tank Disc:** falsche aniSearch-Seite. AniList nennt zwei Panzer-Lektionen, Seite 9732 führt vier Picture Dramas derselben Disc, und aniSearch ordnet 9732 selbst MAL 23137 zu (unser Titel: 29853). Die Bindung stammte aus einer Liste vom 06.10.2026. Verworfen in `data/anisearch-mal-verworfen.json`.
- **`titel-de` 129610:** „Sonic X“ (de.wikipedia: 3. Staffel, TMDB gleich).
- **`titel-de` 108972 Space Dandy 2 Picture Drama:** Das Deutsch stammte von der Crunchyroll-Serie, die nur die 26 Folgen der beiden Staffeln führt. Der Weg ist widerlegt und entfällt, damit auch der Bedarf an einem deutschen Namen.
- **`studio` 102473:** Chinese Cartoon Production. Der Zweifel vom 19.12. ist geklärt: Chan Ying und Chang Ying sind 張英, der den Film bezahlte. **5000004:** Topcraft und Rankin/Bass Productions.

**Gesperrt:** `weg-ohne-adresse` 150672 Oshi no Ko. Anime2You verlinkt nur die Senderseite bei Joyn (`data/maengel-quelle-gesperrt.json`).

**Offen, ohne Beleg:**

- `titel-de` 1941 Moonlight Mile: de.wikipedia kennt nur den Spielfilm; aniSearch nennt ADV Films Germany als „Abgebrochen“ ohne Namen.
- `titel-de` 2108 MegaMan AXESS: de.wikipedia „Weitere Staffeln blieben jedoch aus“. Es fehlt nicht der Name, sondern die deutsche Fassung. Offen ist der Mangel nur, weil JustWatch die DVD der ersten Staffel auch hier nennt. Die Frage, ob solche Titel die Ausnahme bekommen, liegt seit dem 12.12. bei Daniel.
- `studio` 5000002 Zorros Geheimnis: keine Quelle nennt eines.
- `laufzeit` 10017963 Baby Shark: en.wikipedia nennt 11 Minuten je Segment und 34 Sendungen in Staffel 1, wir führen 28 Folgen. Die Zählung passt nicht. `laufzeit` 10020137 Der eingebildete Esel: Wikipedia (de, zh) ohne Eintrag.

**Funde, nicht geändert:**

- 129610 Sonic X, dritte Staffel: Der Prime-Weg zeigt auf die Seite, die JustWatch als Staffel 1 führt; für Staffel 3 nennt JustWatch kein Angebot.
- 150672 bei Joyn: Der Weg trägt `zugang: abo`, Anime2You schreibt „kostenlos“.
