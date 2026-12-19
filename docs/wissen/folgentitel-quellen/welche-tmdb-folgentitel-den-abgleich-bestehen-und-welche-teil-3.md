<!-- Fortsetzung von „Welche TMDB-Folgentitel den Abgleich bestehen — und welche nicht (09.12.2026, Prüferrunde 2 zu PR 6380)“ (Teil 3 von 3), Teil 1: welche-tmdb-folgentitel-den-abgleich-bestehen-und-welche.md -->
### Wirkung auf die Abrufreihenfolge: keine Verdrängung

`LUECKE_LIMIT = 128` (`lib/tmdb-folgen-luecke.ts`), der Wochenlauf ruft mit `--limit 300` (`refresh-weekly.yml`). Von den 119 Kurzserien im Katalog haben 63 eine TMDB-Kennung und sind kein Film, 42 davon keinen Eintrag, und **23** haben eine offene Lücke und keinen gültigen 404-Vermerk — nur diese 23 sind Lückentitel (die Zahl 99 der ersten Fassung zählte Kurzserien ohne diese Bedingungen).

| Lauf | Lückentitel alt → neu | Gesamtwahl alt → neu | verdrängt |
|---|---|---|---|
| Tag 1 (09.12.2026) | 0 → 23 (Plätze 1 bis 23, Lücke 2 bis 5) | 240 → 263 | 0 |
| Tag 2 (nächster Wochenlauf, 16.12.2026) | 0 → 0 | 15 → 15 | 0 |

Beide Zahlen bleiben weit unter 128 und 300, darum verdrängt keine Kurzserie einen bisherigen Lückentitel. „Dauerhaft vorn" kann keine stehen: `waehleLuecke` nimmt nur Titel **ohne** Eintrag (`.filter((k) => !bestand[k.id])`); nach dem ersten Abruf hat die Kurzserie einen, auch wenn TMDB dort nur englische Titel führt. Ohne Anbieter kommt sie danach gar nicht wieder dran, mit Anbieter erst nach der Altersgrenze und dann hinter den Lückentiteln. Eine zusätzliche Sperre braucht es dafür nicht; vier Zusicherungen in `check-folgentitel-gegenprobe.ts` halten das Verhalten fest, ein Mutant („Lückentitel mit Eintrag kommen wieder vorn dran") fängt den Rückfall.

**Lehre für den nächsten Zuordnungsweg:** Ein neuer Weg wird je neu geschlossenem Ziel **inhaltlich** belegt (zwei Angaben gegen eine zweite Quelle), nicht nur gezählt; jede Toleranz (Jahr, Länge, Anteil) nennt die Fälle, die allein durch sie hereinkommen, sonst gilt 0. Fehlt der Beleg, bleibt die Lücke offen — über einen Riegel im Weg, nicht über eine Ausnahmeliste. Dieser Satz gehört als Punkt in `.claude/baum/daten/grundsaetze.md`; in diesem Lauf war die Regeldatei schreibgeschützt (Zustimmung fehlte), der Punkt ist also noch nachzutragen. Stand 11.12.2026: Der Punkt fehlt weiterhin (`git grep -n "inhaltlich" -- .claude/baum .claude/rules` findet nur K12 in `.claude/baum/pruefen/pruefer/k9o-k13.md`, nicht in `grundsaetze.md`); offen für den Dirigenten.
