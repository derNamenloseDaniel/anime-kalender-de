# Staffelzählung: Rest der bekannten Abweichungen

Stand 18.12.2026 (zweiter Zug nach den Unterreihen aus PR 7278). Liste: `pipeline/lib/remake-zaehlung-bekannt.ts`, Wächter `pipeline/check-remake-zaehlung-bestand.ts`.

## Gelöst (11 → 3)

| Schlüssel | Befund | Lösung |
|---|---|---|
| Berserk 2 | 2016 stand als Staffel 2, 2017 trägt „Staffel 2“ im Namen; die Memorial Edition (2022) wäre Staffel 3 | Unterreihen 21560 (2016/2017: Staffel 1, 2) und 155011; Quelle de.wikipedia „Berserk“: weitere Serie über zwei Staffeln, Memorial Edition als dritte Serie |
| Bleach 3 | The Separation und The Conflict beide „Staffel 3“ | Unterreihe 116674: Thousand-Year Blood War zählt 1 bis 4; fernsehserien.de führt bei den Discs „Thousand Year Blood War: Staffel 1/2/3“. The Calamity als 4 ist abgeleitet |
| Pretty Cure 22, 23 | Zwei Miniserien (162720 Full Bloom, 162722 Mirai Days) verschoben die Position | `data/spinoff-von-hand.yaml`; en.wikipedia „Pretty Cure“ nennt beide unter „Spin-offs“. Danach: Wonderful 21, Season 22, Star Detective 23, FUNtasic 24 |
| Pokémon 16 | Kein Datenfehler: zwei AniList-Einträge liegen in der belegten deutschen Staffel 16 (TMDB) | Prüfer korrigiert: `doppelteNummern()` übergeht Staffeln, die `geteilteStaffeln()` (Staffelliste) auf mehrere Einträge legt |

## Offen (3), mit Grund

- **Bakemonogatari 2, 3.** fernsehserien.de („Monogatari“, `/bakemonogatari`, gelesen 18.12.2026) zählt vier Staffeln: First Season (Folge 1–15), Second Season (ab 31), Final Season (59–74, „Yotsugi Doll“ bis „Shinobu Mail“), Staffel 4 (91–104, ab 13.07.2024 Crunchyroll, die OFF & MONSTER Season). Folge 16–30 stehen in keiner Staffel. Die Zuordnung der AniList-Teile (Nisemonogatari, Nekomonogatari, Hanamonogatari, beide Owarimonogatari) braucht einen Folgenvergleich; eine Unterreihe wäre falsch, weil fernsehserien.de durchzählt.
- **Fate/Stay Night 2.** „Fate/strange Fake (Zoku-hen)“ trägt „Staffel 2“ ohne Datum und sortiert hinter „Prisma Illya: FINALE“ (2027). Eine Unterreihe bräuchte drei Einträge (strange Fake, FINALE, Zoku-hen), die Reihe zählt zudem zwölf eigenständige Serien als Staffeln. Lösbar, sobald Zoku-hen ein Datum hat.

## Lehre

Eine Unterreihe schneidet „alles danach“: Vor dem Eintrag mit `stand.ts`-artigem Probelauf prüfen, was dahinter in die Gruppe fällt (Berserk: die Memorial Edition wäre Staffel 3 geworden).
