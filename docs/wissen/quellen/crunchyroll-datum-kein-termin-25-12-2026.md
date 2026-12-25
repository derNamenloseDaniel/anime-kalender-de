## Crunchyrolls Datum für „kein Termin“ (25.12.2026)

**Befund.** Einige deutsche Folgen tragen `premium_available_date` zwischen `2001-01-01T20:00:00Z` und `2001-01-02T07:59:00Z`. Das heißt „kein Termin“. Am 25.12.2026 waren es sieben Blöcke (je Serie der jüngste Abruf). Bei sechs stand bis August 2026 ein echter Tag (`data/cr-spaetester-termin.json`).

**Der gemerkte Tag ist nicht immer der deutsche Start.** Die Rohantwort vom 22.08.2026 (Commit `0149395d52`) nennt zu jeder Folge auch den Tag des japanischen Originals. Nur wenn der deutsche Tag deutlich danach liegt, belegt er die deutsche Fassung:

| Serie | gemerkt (deutsch) | Original | Anime2You | gilt |
|---|---|---|---|---|
| Noblesse | 18.11.2020 | 07.10.2020 | 431233: ab 18.11.2020 auf Deutsch | ja |
| The World’s Finest Assassin | 24.11.2021 | 06.10.2021 | 527928 (25.11.2021): ab sofort mit Dub, mittwochs 21:00 Uhr | ja |
| The Faraway Paladin | 27.11.2021 | 09.10.2021 | 521299: ab 27.11.2021 auf Deutsch | ja |
| Tribe Nine | 07.03.2023 | 23.08.2022 | 657368 (08.03.2023): alle zwölf Folgen ab sofort auf Deutsch | ja |
| Ranking of Kings | 06.01.2022 | 06.01.2022, 22 von 23 Folgen gleich | 535102: ab Januar 2022 mit Untertiteln; 520249: Synchro seit Oktober 2021 bei WAKANIM | nein |
| The Dungeon of Black Company | 08.03.2022 | 08.03.2022, 12 von 12 gleich | 496375 (23.07.2021): schon auf Deutsch, bei WAKANIM | nein |

Beim siebten, Kaguya-sama: Love is War -Ultra Romantic-, trägt nur Folge 13 das Datum, und es ist nichts gemerkt.

**Regel** (`ersetzePlatzhalter` in `pipeline/lib/cr-spaetester-termin.ts`): Der Block bekommt die gemerkten Tage, wenn für jede betroffene Folge einer gemerkt ist, jeder mehr als zwei Tage nach dem Original liegt und die Folgen danach nicht rückwärts laufen. Die Fundstelle steht als Adresse der Rohantwort in `sources`. Verworfene Blöcke, auf deren Serie ein Titel zeigt, stehen mit Grund im Lauf und in `data/termine-ausgelassen.json`.

**Tag des Originals.** Das Feld `original` im Gedächtnis kommt aus derselben Datei und demselben Commit wie der gemerkte Tag: `premium_available_date` der Folge, deren `versions` die deutsche Kennung nennt. Der heutige Tag des Originals taugt nicht zum Vergleich, auch ihn ändert Crunchyroll (Tribe Nine: 23.08.2022, heute 11.01.2022).

**Grenze.** Der Abruf merkt `original` nicht mit. Bekommt ein weiterer Block das Datum für „kein Termin“, steht er mit „Tag des Originals nicht gemerkt“ in der Liste; dann den Tag aus der Rohantwort im Git-Verlauf nachtragen.

**Folgen ohne Nummer.** Eine Zusammenfassung führt Crunchyroll als „7.5“, bei uns ohne `nummer`. Geht die Folgenzahl des Titels nur ohne sie auf, zählt sie nicht (`ohneZwischenfolgen` in `pipeline/lib/crunchyroll-termine.ts`). Das betrifft am 25.12.2026 nur The Faraway Paladin; vorher fiel dort auch die zweite Staffel durch.
