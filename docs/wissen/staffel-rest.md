# Staffelzählung: Rest der bekannten Abweichungen

Stand 18.12.2026 (dritter Zug). Liste: `pipeline/lib/remake-zaehlung-bekannt.ts`, Wächter `pipeline/check-remake-zaehlung-bestand.ts`.

## Gelöst (11 → 1)

| Schlüssel | Befund | Lösung |
|---|---|---|
| Berserk 2 | 2016 stand als Staffel 2, 2017 trägt „Staffel 2“ im Namen; die Memorial Edition (2022) wäre Staffel 3 | Unterreihen 21560 und 155011; Quelle de.wikipedia „Berserk“ |
| Bleach 3 | The Separation und The Conflict beide „Staffel 3“ | Unterreihe 116674: Thousand-Year Blood War zählt 1 bis 4; fernsehserien.de „Bleach“ (Discs) |
| Pretty Cure 22, 23 | Zwei Miniserien (162720, 162722) verschoben die Position | `data/spinoff-von-hand.yaml`; en.wikipedia „Pretty Cure“ |
| Pokémon 16 | Kein Datenfehler: zwei AniList-Einträge in der belegten Staffel 16 | `doppelteNummern()` übergeht `geteilteStaffeln()` |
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

## Offen (1)

- **Fate/Stay Night 2.** „Fate/strange Fake (Zoku-hen)“ trägt „Staffel 2“ ohne Datum und sortiert hinter „Prisma Illya: FINALE“ (2027). Eine Unterreihe bräuchte drei Einträge (strange Fake, FINALE, Zoku-hen), die Reihe zählt zudem zwölf eigenständige Serien als Staffeln. Am 18.12.2026 belegt thepopverse.com („Fate/strange Fake Season 2 confirmed“, Anime NYC 2026) nur die Ankündigung durch Aniplex, ohne Termin; offen bis eine Quelle ein Datum nennt.

## Lehre

Eine Unterreihe schneidet „alles danach“: Vor dem Eintrag mit Probelauf prüfen, was dahinter in die Gruppe fällt (Berserk: die Memorial Edition wäre Staffel 3 geworden). Zählt die deutsche Quelle durch (Bakemonogatari), ist `teil` richtig, keine Unterreihe.
