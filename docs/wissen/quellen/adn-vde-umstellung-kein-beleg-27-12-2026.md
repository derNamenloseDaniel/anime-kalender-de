## ADN: `vde` aus einer Umstellung ist kein Beleg, auch nicht im Handbeleg (27.12.2026)

Am 03.12.2026 setzte ADN bei 509 alten Folgen in 10 Reihen auf einen Schlag `vde`. Widerlegt am 27.12.2026: Tougen Anki Staffel 2, Folge 1 (Video 32922) bietet im Player nur Japanisch, die Schnittstelle nennt `vde`.

**Regel** (`pipeline/lib/adn-ungeklaert.ts`): Ab 6 alten Folgen einer Reihe oder 40 am Tag ist der Wechsel ungeklärt, weder ja noch nein. Seit 27.12. gilt das auch für eine Reihe ohne früheres Deutsch: „Kids on the Slope“ sprang am 29.08. mit allen zwölf Folgen, ADN hatte sie nur mit Untertiteln angekündigt. Eine neue Folge, die gleich mit `vde` erscheint, zählt weiter.

**Freigabe:** Belegt eine zweite Quelle oder der Player den Ton, kommen die Videokennungen nach `freigegeben` in `data/adn-ungeklaert.json`. Freigegeben sind Dragon Hatchling (1347: ADN-News vom 01.08. und 15.10.2026 zur deutschen Synchro) und I Parry Everything (1207: ADN-News vom 02.11.2026 „jetzt auf Deutsch“).

**Handbeleg** (`pipeline/lib/handbeleg-adn-sprung.ts`): Ein ADN-Ja ab dem Tag des Sprungs zählt nur mit einer Messung im Player („im Player gemessen“ in der `note`), einem Artikel mit Adresse oder einer `zweiteQuelle`, die nicht wieder ADN selbst ist (Schnittstelle, Katalog, Titelseite). „Im Player nicht gemessen“ oder „Prüfung im Player steht aus“ ist keine Messung. Auch „Tonspuren: ja, de“ aus der Erweiterung ist bei ADN keine Messung, sie liest dieselbe Schnittstelle. Der Bau überliest solche Zeilen; `check:handbelege` bricht bei von Hand geschriebenen ab und warnt bei gemeldeten.

**Zwei Nebenwege geschlossen:** Der Katalogabgleich (`belegeAdnUeberKatalog`) und der ADN-Weg am Cartoon (`adnShowsLesen`) lasen `adn-catalog.json` ohne diese Regel. Am 27.12. betraf das keinen Titel.

**Geprüfte Titel (27.12.2026):**

| Titel | Ergebnis |
|---|---|
| Tougen Anki Staffel 2 (204650), Dorohedoro Staffel 1 (105228) | hingen allein an der Umstellung, Weg entfällt |
| Terra Formars (20629), JoJo 20799 und 21450, Death Parade (20931), Dan Da Dan 171018 und 185660 | ihre ADN-Staffel trug `vde` schon am 24.08.2026 |
| Dorohedoro Staffel 2 (173172) | `vde` seit 24.08.2026, Beleg vom 15.10.2026, ADN nennt sie Simuldub |
| One Piece (21) | Bereiche 1–491, 493–516 und Folge 1088 stammen aus August bis November 2026; die 402 umgestellten Folgen stehen als „nein“ |

Prüfung: `pipeline/check-handbeleg-adn-sprung.ts`, `pipeline/check-adn-ungeklaert.ts`.
