## Mehrdeutige Anker gegen die PR-Basis (01.01.2027)

**Anlass.** `--alle` meldete „0 Anker nicht auffindbar“, obwohl nach einem Merge ein Anker auf der zweiten von zwei gleichen Zeilen stand (#8813: 652 statt 637). Die Vorprüfung vergleicht mit der Basis, läuft aber nur beim Einreichen; spätere Pushes sah niemand.

**Regel.** `tools/mutationsanker-basis.mjs` bildet bei Suchtexten auf mehreren Zeilen die Zeile der Basis über den Diff auf die heutige Quelle ab. Trifft der Anker eine andere, ist `--alle`, `--diff` (Haken vor `git push`), der Aufruf mit Listen und `mutationsanker-alle.test.mjs` (Kette) rot. `--ankern` setzt ihn um.

- Nur wo sich die Quelle gegenüber der Basis geändert hat; wer allein die Liste berichtigt, wird nicht gemeldet.
- Absichtlich eine andere Fundstelle: neuer Mutantenname, im PR auch „Anker: absichtlich – Grund“.
- Suchtext auf nur einer Zeile: Eine überholte `zeile` bleibt ein Hinweis und ist kein Befund (#8825: `seiten-umleitungen.ts` 68, 69, 77 trafen richtig).

**Laufzeit** von `--alle` über 1221 Listen, warm: etwa 5 s mehr (Baum der Basis lesen 2,8 s, vergleichen 2,4 s).
