## `bild-fremdsprachig`: Stand 28.11.2026 (Gruppen A bis E, Auftrag tmdb-hand-gruppe-e)

Gemessen an `data/maengel.json` (28.11.2026): **539 offen**, 230 behoben, Regel `fremdeBilder` (`pipeline/lib/bild-sprache.ts`) gegen `public/data/titles.json` (Stand `ded517612b`), `data/tmdb-poster.json`, `tmdb-banner.json`, `tmdb-titles.json`. Summe der Gruppen = 539:

| Gruppe | Titel | Ursache | Weg |
|---|---|---|---|
| A | 183 | Kennung vorhanden, AniList-Banner steht bewusst, TMDB-Serienbild zeigt anderen Teil | Regelfrage (zählt ein AniList-Banner, das ein falsches Serienbild verdrängt?) oder Handbild |
| B | 41 | Kennung vorhanden, Serienbild eines anderen Teils bleibt mangels AniList-Banner (frühere „44 Rest-Falschangabe“) | nur Handbild |
| C | 98 | TMDB-Plakat `ja` ohne `nurJa` (Eintrag vor Fix #4790) | Plakat-Lauf `refresh-weekly` (Mo 30.11.) |
| D | 140 | ohne Kennung, Plakat `ja` ohne `nurJa` | Plakat-Lauf (Staffelsuche), Rest Handrecherche |
| E | 77 | ohne Kennung, nur AniList-Bilder | Handsuche, `data/tmdb-von-hand.yaml` |

**E von Hand gesucht (28.11.2026):** 8 Titel eingetragen (TMDB-Serie bzw. Film umfasst den Titel ganz: 1050, 2476, 21858, 104325, 9032, 111015, 17657, 97672), 1 schon bewusst `ohne` (Tekkon Kinkreet Pilot 99717, Handbeleg vom 10.11.), 1 ohne Fund (FAKE 365, zwei Suchen: „FAKE 1998“, „FAKE フェイク Matoh“), 66 sind Staffeln, OVA oder Specials einer größeren TMDB-Serie (Beispiele: Beyblade G-Revolution Staffel 3 von tv/54728, Freezing Vibration Staffel 2 von tv/38441, Moonlight Mile 1st Season von tv/26792, Meine Liebe Staffel 1 von tv/34662, Sylvarant von tv/68007) und bleiben ohne Eintrag, weil das Serienbild sonst in `serienbildFremd` fiele (Gruppe A). Ein `ohne: true` ist hier nicht möglich: 38 der 77 tragen einen `null`-Eintrag in `tmdb-poster.json`, den `pipeline/check-tmdb-reihenfremd.ts` bei einem `ohne`-Titel hart rot meldet. Die Mängelzahl sinkt erst nach dem Abruf von Plakat und Banner unter den neuen Kennungen (Lauf 30.11.), die Regel liest die Kennung nicht.
