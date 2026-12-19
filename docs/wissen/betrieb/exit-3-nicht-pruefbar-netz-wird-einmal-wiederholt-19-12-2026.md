## Exit 3 = „nicht prüfbar (Netz)“: einmal wiederholen (19.12.2026, N-628)

Eine Prüfung, die ihr Urteil nur mit Netz fällen kann (heute `tools/tmdb-bilddatum-bestand.mjs`, PR 7345), endet bei bleibendem Netzausfall mit Exit 3 und der Zeile „nicht prüfbar (Netz)“. Das ist weder grün noch ein Verstoß (Exit 1, „VERSTÖSSE: n“). Anlass: Ein Netz-Timeout machte die Kette dreimal ohne Bezug zum Diff rot (PR 7322, 7331, 7341), jedes Mal half nur ein Neustart von Hand.

- **Sammler:** `tools/check-logic-alle.mjs` (damit `check:logic` und `check:bestand-liste`, die Liste `tools/check-bestand-liste.txt`) fährt die Prüfungen über `laufePool` in `tools/arbeiterpool.mjs` mit `wiederholeExit: 3`.
- **Regel:** Endet eine Prüfung mit Exit 3, läuft sie nach 20 s (`NETZ_PAUSE_S`) genau einmal erneut, keine Schleife. Das zweite Ergebnis zählt: grün oder ein echtes Urteil (auch Exit 1) gilt wie sonst. Bleibt Exit 3, ist der Lauf rot mit eigener Zeile „<name>: <prüfung>: nicht prüfbar (Netz), auch nach einer Wiederholung (Exit 3)“, die Liste der roten markiert sie, der Exit-Code bleibt 3 (mit `--alle` oder in CI 1).
- **Nur Exit 3:** alle anderen Codes laufen unverändert einmal. Wer Exit 3 für etwas anderes als „Netz“ braucht, nimmt einen anderen Code (die Wegwerf-Prüfungen der Tests nehmen Exit 2).
- **Nicht erfasst:** die einzeln verketteten Skripte der Kette `check:bestand` in `package.json` und `tools/pr-bestand-zaehlen.mjs` (liest nur „VERSTÖSSE: n“) kennen die Wiederholung nicht; nur Prüfungen in einer Liste laufen über den Pool.
- **Prüfung:** `tools/netz-wiederholen.test.mjs` (Fakes: erst 3 dann 0, zweimal 3, Urteil, grün) mit Mutationsliste `tools/mutationen/netz-wiederholen.json`; `NETZ_WIEDERHOLEN_PAUSE_S` kürzt die Pause nur dort.
