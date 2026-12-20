# Staffelzählung: Rest der bekannten Abweichungen

Stand 20.12.2026 (vierter Zug). Liste: `pipeline/lib/remake-zaehlung-bekannt.ts`, Wächter `pipeline/check-remake-zaehlung-bestand.ts`.

## Gelöst (19 → 0)

| Schlüssel | Befund | Lösung |
|---|---|---|
| Berserk 2 | 2016 stand als Staffel 2, 2017 trägt „Staffel 2“ im Namen; die Memorial Edition (2022) wäre Staffel 3 | Unterreihen 21560 und 155011; Quelle de.wikipedia „Berserk“ |
| Bleach 3 | The Separation und The Conflict beide „Staffel 3“ | Unterreihe 116674: Thousand-Year Blood War zählt 1 bis 4; fernsehserien.de „Bleach“ (Discs) |
| Pretty Cure 22, 23 | Zwei Miniserien (162720, 162722) verschoben die Position | `data/spinoff-von-hand.yaml`; en.wikipedia „Pretty Cure“ |
| Pokémon 16 | Kein Datenfehler: zwei AniList-Einträge in der belegten Staffel 16 | `doppelteNummern()` übergeht `geteilteStaffeln()` |
| Fate/Stay Night 2 | „Fate/strange Fake (Zoku-hen)“ trug „Staffel 2“ ohne Datum und sortierte hinter „Prisma Illya: FINALE“; die Reihe zählte elf Fernsehserien als Staffel 1 bis 11 | fünf Unterreihen und Prisma Illya als eigene Serie, siehe „Fate“ |
| Bakemonogatari 2, 3 | Position zählte Nisemonogatari 2, Nekomonogatari 3, Owarimonogatari „Staffel 2“ (aniSearch-Name) ebenfalls 2 | `data/staffel-von-hand.yaml` mit `teil`, siehe unten |

### Bakemonogatari

fernsehserien.de („Monogatari“, `/bakemonogatari/episodenguide`, gelesen 18.12.2026) zählt vier Staffeln. Die Sendetage legen die Grenzen auf die AniList-Teile:

| Staffel | Sendetage | AniList-Teile (Platz) |
|---|---|---|
| 1 First Season | bis 31.12.2012, 30 Folgen | Bakemonogatari 15, Nisemonogatari 11 (2), Nekomonogatari: Black 4 (3) |
| 2 Second Season | 07.07.2013 bis 16.08.2014 | Second Season (1), Hanamonogatari (2) |
| 3 Final Season | 31.12.2014 bis 13.08.2017 | Tsukimonogatari (1), Owarimonogatari (2), Owarimonogatari: Staffel 2 (3) |
| 4 | ab 2024, 14 Folgen | OFF & MONSTER Season |

`teil` im Handeintrag gibt den Platz bei mehreren Titeln einer Staffel (`staffelTeil`, `festeStaffel()`); Staffel 1 gilt nur mit Teil ab 2.
**Nicht belegt:** Die Seitenzahlen von Staffel 2 (28) und 3 (32) liegen drei unter der Summe der AniList-Teile (31, 35); ein Folgenvergleich je Folge fehlt, die Zuordnung stützt sich auf Sendetage und Folgentitel am Anfang und Ende. Koyomimonogatari (3.18–3.29) ist bei uns Beiwerk; Zoku Owarimonogatari (2019) steht nicht auf der Seite. Alle Teile außer dem ersten sind „ohne Synchro“, die Zählung folgt der deutschen Seite, nicht einer Synchronfassung.

### Fate

fernsehserien.de (`/episodenguide`, gelesen 20.12.2026) führt jede Serie mit eigener Zählung: Unlimited Blade Works Staffel 1 und 2, Prisma Illya Staffel 2 bis 4 (Staffel 1 ist die ONA von 2013), Apocrypha, Last Encore, Babylonia und strange Fake je Staffel 1. Zoku-hen (angekündigt ohne Termin, thepopverse.com 18.12.2026) ist deshalb Staffel 2 von strange Fake.
Umsetzung: `data/unterreihe-von-hand.yaml` (19603, 98035, 21717, 103275, 166617) und `data/spinoff-von-hand.yaml` (Prisma Illya 20467, 20845, 21379, 138511 als eigene Serie ohne Nummer in der Fate-Reihe, sonst schnitte sie UBW auseinander); Test `fate()` in `pipeline/check-unterreihe-zaehlung.ts`.
Vorher: Stay Night 1, Illya 2wei! 2, UBW 3, UBW 2 4, 2wei Herz! 5, 3rei!! 6, Apocrypha 7, Last Encore 8, Babylonia 9, strange Fake 10, FINALE 11, Zoku-hen 2. Nachher: Stay Night, Apocrypha, Last Encore, Babylonia je allein, UBW 1 und 2, strange Fake 1 und Zoku-hen 2.
**Nicht belegt:** Eigene Staffelnummern für Prisma Illya (2 bis 4, FINALE vermutlich 5) zeigt die Reihenliste nicht; die Zählmechanik kennt keine zwei verschränkten Unterreihen. Last Encore Staffel 2 („Illustrias Geocentric Theory“) liegt bei uns als Special außerhalb der Zählung.

## Offen (0)

Keine Reste: `check-remake-zaehlung-bestand.ts` meldet 0 doppelte Nummern, `BEKANNT_HOECHSTENS` steht auf 0.

## Lehre

Eine Unterreihe schneidet „alles danach“: Vor dem Eintrag mit Probelauf prüfen, was dahinter in die Gruppe fällt (Berserk: die Memorial Edition wäre Staffel 3 geworden). Zählt die deutsche Quelle durch (Bakemonogatari), ist `teil` richtig, keine Unterreihe.
