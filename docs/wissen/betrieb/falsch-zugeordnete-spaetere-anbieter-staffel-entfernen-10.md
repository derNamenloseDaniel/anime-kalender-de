## Falsch zugeordnete spätere Anbieter-Staffel entfernen (10.11.2026)

Eine über die Staffelsumme (F100, PR 2703) zugeordnete spätere Staffel steht als Handbeleg in `data/dub-confirmed.yaml`: `note` trägt den Vermerk `Umrechnung: Staffelsumme – … bestätigt durch: <Merkmal> (n von m …)`, `url` ist die Anbieter-Adresse. Falsch zugeordnet ist sie, wenn die Adresse einem anderen Titel gehört (Louds/Barbie, 81186971) oder der Versatz nicht stimmt. Weg:

1. Ursache klären: gehört die Meldung einem fremden Titel, zuerst die Zeilen aus `titel_zeile` löschen (Abschnitt davor), sonst entsteht der Beleg beim nächsten Bau neu.
2. Den Handbeleg in `data/dub-confirmed.yaml` löschen oder auf den richtigen Bereich umstellen; wer ihn als falsch entfernt, trägt Kennung und Adresse in `data/belege-entfernt.yaml` ein (Regel und Ausnahme bei echten Ja-Blöcken: `datensatz/entfernte-fehlbelege-data-belege-entfernt-yaml-28-10-2026.md`, „Entfernte Fehlbelege“).
3. `npx tsx pipeline/check-handbelege.ts` (ein Vermerk „Staffelsumme“ ohne „bestätigt durch:“ ist rot) und `node tools/erneut-melden.mjs --pruefen`.
4. `OFFEN_OHNE_ZUORDNUNG` darf nur sinken: ein Eintrag fliegt erst raus, wenn die Zuordnung belegt ist, und kommt nie wieder hinein. Eine neue Liste ab Staffel > 1 meldet `check-handbelege.ts` seit 28.12.2026 als WARNUNG (`neuOffen`) und hält den Bestand nicht mehr an; ihre Meldungen bleiben liegen.
