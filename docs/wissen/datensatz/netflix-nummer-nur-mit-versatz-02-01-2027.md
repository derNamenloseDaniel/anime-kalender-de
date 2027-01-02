## Netflix’ Folgennummer gilt nur mit belegtem Versatz (02.01.2027)

Anlass: Netflix führt Beat Bugs in drei Staffeln zu 13, 13 und 26 Folgen, wir zählen 78. Die Summe passt nicht, und der übliche Weg schrieb jede Staffel mit ihrer eigenen Nummer hin: Staffel 3 stand auf den Folgen 1–26 statt 53–78. Im Bestand waren 146 Belege an 59 Titeln betroffen.

**Regel** (`paareEinesTitels` in `pipeline/lib/folgenbereiche.ts`): Hat ein Titel von uns mehrere Staffeln beim Anbieter, gilt der Versatz nur, wenn die Folgensumme passt (Spielraum 3). Sonst gibt es nur noch zwei sichere Aussagen ohne Versatz:

- Genau eine Staffel des Anbieters ist so lang wie unser Titel: Dann ist er diese Staffel.
- Der Titel ist ein Anime und länger als Staffel 1: Dann beginnt Staffel 1 bei seiner Folge 1. Bei einem Cartoon nicht, dort zählt Netflix oft Doppelfolgen.

Ist unsere Folgenzahl unbekannt, gilt die Nummer nur, wenn der Anbieter durchzählt (One Piece: 1, 62, 78). Alles andere geht an `staffel-abschnitt.ts` (Folgentitel oder Staffelnummer, dazu die Länge) oder bleibt mit Grund liegen: „Der Anbieter führt 3 Staffeln mit zusammen 52 Folgen, wir 78: Welche unserer Folgen gemeint sind, ist offen“.

**`staffel-abschnitt.ts` kann seither mehr:**

- Gleich viele einzelne Folgen: Jede gilt für sich, auch Ja neben Nein und einzelne Meldungen. Stehen die Folgentitel bei uns in anderer Reihenfolge, bleibt Ja neben Nein offen.
- Die Staffelnummer allein zählt nur, wenn die Staffeln davor zu unseren passen. Bei Dee und ihre Freunde in Oz ist Netflix’ Staffel 1 der Film, seine Staffel 2 also unsere erste.
- Ohne Staffelliste des Anbieters entscheiden allein die Folgentitel. Die höchste gemeldete Nummer ist keine Folgenzahl.

**Ein Beleg für die ganze Serie ohne Bereich** steht dort, wo jede Staffel bei Netflix deutsch gemessen ist, die Zuordnung zu unseren Folgen aber offen: Mascha und der Bär, Bibi Blocksberg, Danger Mouse (1981), Cocomelon, Charlie’s Colorforms City, My Little Pony: Erzähle deine Geschichte, Team Zenko Go.

**Fremde Serien unter einer Netflix-Adresse:** Bis zum 03.11.2026 meldete die Erweiterung nach einem Seitenwechsel Folgen der vorigen Seite unter der neuen Adresse (Wissen: `docs/wissen/erweiterung/netflix-meldung-nur-unter-der-adresse-ihrer-folgen-03-11.md`). Folgentitel verrieten sechs weitere Adressen mit 193 Meldungen:

| Adresse | gehört zu | dort gemeldet war |
|---|---|---|
| 70171947 | Mission Scooby-Doo | Archer |
| 81279322 | Unicorn Academy | Cocomelon |
| 81245457 | Bee and PuppyCat | Kung Fu Panda: Der Drachenritter |
| 81280926 | Headspace | Unicorn Academy |
| 81772673 | Mating Season | Monster High |
| 81221345 | Kleinreimstadt zum Mitsingen | Mulligan |

Falsch auf der Seite standen dadurch Mission Scooby-Doo 1–10 und Unicorn Academy; beide Belege sind berichtigt.

**Offen:** Karmas Welt (81516765 zeigt Musikvideos), Saiki K. Folge 1 (wohl aus Netflix-Staffel 3) und Uncle from Another World (gemessen ist nur Folge 1, unter seiner Adresse lag Made in Abyss).
