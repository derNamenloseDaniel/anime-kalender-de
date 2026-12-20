/**
 * Die am 03.11.2026 noch gemessenen doppelten Staffelnummern in Reihen ohne Neuverfilmung (Schlüssel `Reihe|Nummer`, `doppelteNummern`),
 * nachdem die Spin-offs aus `data/spinoff-von-hand.yaml` aus der Zählung genommen sind (18 der ursprünglich 37 Fälle gelöst). Die übrigen
 * 19 sind keine Spin-offs; Urusei Yatsura 2022 ist seit 11.11.2026 als Neuverfilmung in `data/remake-von-hand.yaml`, 14 blieben; seit 20.11.2026 sind die drei Pokémon-Schlüssel durch `data/curated/pokemon-staffeln.yaml` gelöst (11 bleiben); dafür steht seit 20.11.2026 „Pokémon|16/-“ darin: Staffel 16 trägt zwei AniList-Einträge (17115, 17873), die Teil-Beschriftung 16A/16B ist ohne erreichbare Quelle nicht belegt (14 → 12 gegenüber main). Ein Teil
 * nennt „Staffel 2" im eigenen Namen, während die Position diese Nummer schon vergeben hat (Baki, Pokémon, Tokyo Ghoul, Berserk, Fate/Stay
 * Night, Bakemonogatari), eine Unterreihe zählt neu (Ghost in the Shell: SAC_2045, The King’s Avatar) oder die deutsche Staffelangabe
 * kollidiert mit der Position (Seven Deadly Sins, Bleach). Jeder Rest ist nur mit neuer Zählmechanik (Unterreihen) lösbar, nicht mit einer
 * belegten Datenkorrektur (Prüfung 11.11.2026 an `franchises.json`). Stand 04.12.2026 (Q7h, an `franchises.json` gemessen): Tokyo Ghoul (`data/staffel-von-hand.yaml`, PR 4459) und
 * Seven Deadly Sins (dieselbe Datei, PR 4644) sind gelöst und gestrichen, The King’s Avatar ebenfalls (die drei Specials-Folgen 101410 stehen in `data/spinoff-von-hand.yaml`);
 * neu stehen Pretty Cure 22 und 23 darin: zwei Fortsetzungs-Miniserien (162720 „Precure Full Bloom“, 162722 „Season 13 Sequel“, je 12 Folgen) verschieben die Position,
 * „Pretty Cure Season 22“ nennt die Nummer im Namen (offen, 11 Schlüssel). Neue Schlüssel meldet `check-remake-zaehlung-bestand.ts` namentlich;
 * die Liste darf nur schrumpfen. Stand 18.12.2026: Baki und Ghost in the Shell (SAC 2, 3) sind durch Unterreihen gelöst (`data/unterreihe-von-hand.yaml`, `neueZaehlung`), 8 bleiben.
 * Zweiter Zug 18.12.2026: Berserk und Bleach (Unterreihen), Pretty Cure 22/23 (die zwei Miniserien in `data/spinoff-von-hand.yaml`) sind gelöst; Pokémon 16
 * war eine Fehlrechnung des Prüfers (zwei Einträge derselben belegten Staffel, `geteilteStaffeln()`). Dritter Zug 18.12.2026: Bakemonogatari 2, 3 sind durch Handeinträge mit Teil gelöst (`data/staffel-von-hand.yaml`, `staffelTeil`; fernsehserien.de zählt
 * „Monogatari“ als vier Staffeln, Grenzen an den Sendetagen). Vierter Zug 20.12.2026: Fate/Stay Night 2 ist gelöst (fernsehserien.de führt UBW, Apocrypha, Extra, Babylonia und strange Fake je als eigene Serie:
 * fünf Unterreihen in `data/unterreihe-von-hand.yaml`, Prisma Illya als eigene Serie in `data/spinoff-von-hand.yaml`); die Liste ist leer.
 */
export const BEKANNT_DOPPELT_OHNE_REMAKE: readonly string[] = []

/** Obergrenze der Schlüsselliste (Stand 20.12.2026, vierter Zug: 0; 18.12.2026, dritter Zug: 1; zweiter Zug: 3; nach Unterreihen: 8; 11.11.2026: 11, vorher 37, 19): sie darf nur sinken; ein neuer Fall wird als Spin-off gekennzeichnet (data/spinoff-von-hand.yaml). */
export const BEKANNT_HOECHSTENS = 0
