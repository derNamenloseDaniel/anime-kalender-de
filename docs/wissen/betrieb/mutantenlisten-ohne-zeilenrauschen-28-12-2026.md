## Wer nur Zeilen verschiebt, ändert keine Mutantenliste mehr (28.12.2026)

**Anlass.** Jeder PR, der eine Quelldatei verlängerte, musste in `tools/mutationen/*.json` alle verschobenen Nummern samt Namen nachziehen. Fünf freigegebene PRs standen deshalb gleichzeitig im Konflikt mit zug, und in vier zusammengeführten PRs waren 840 von 1118 KB Diff Mutantenlisten.

**Bestand, gemessen.** 1169 Listen, 46.017 Mutanten mit 44.996 Ankern. Bei 2945 Ankern (6,5 %) steht der Suchtext mehrfach in der Datei.

**Regel.** Eine Suche für alle (`findeStelle`, `tools/mutationslaeufer.mjs`):

1. Suchtext auf einer einzigen Zeile: `zeile` ist nur ein Hinweis. Eine überholte Nummer ist kein Befund, auch nicht im Namen.
2. Suchtext auf mehreren Zeilen mit `zeilentext`: Er wählt die Zeile. Das ist die getrimmte Zeile der Fundstelle, und wenn es sie mehrfach gibt, samt den Zeilen davor (höchstens 9 zusammen). Passt er nirgends oder mehrfach, ist das ein Fehler, nie ein Nachbartreffer.
3. Suchtext auf mehreren Zeilen ohne `zeilentext`: Die Nummer muss stimmen, wie bisher. Für 4 der 2945 Anker reichen 9 Zeilen nicht, sie bleiben dauerhaft hier.

**Trifft ein Mutant still einen Nachbarn?** Das sieht man dem Eintrag nicht an, nur dem Vergleich mit der Basis. Die Ratsche `tools/mutationsanker-zeilen.mjs` bildet die Zeile, die der Anker auf der Basis traf, auf die neue Quelle ab. Trifft er jetzt eine andere, ist sie rot. Ohne lesbare Basis ist sie auch rot. Der Merger vergleicht zusätzlich mit dem Kopf des PR.

**Was zu tun ist.** Meldet Wächter oder Vorprüfung etwas: `node tools/mutationsanker.mjs --ankern <datei>`. Der Befehl fasst nur an, was sonst nicht oder falsch träfe, und gibt diesen Einträgen einen `zeilentext`. Ist die gemeinte Zeile gelöscht, meldet er das und setzt nichts um: Mutant streichen oder von Hand setzen. Sonst nichts nachziehen, auch nicht nach einem Basis-Merge. Neue Listen aus `diff-mutanten.mjs` bringen den `zeilentext` mit; von Hand geschriebene bekommen ihn beim ersten `--ankern`, das sie anfasst.

**Gegenprobe an 41 echten Merges nach zug** (Listen von vor dem Merge gegen die Quellen danach, Wahrheit ist die nachgezogene Liste): 22.109 Anker, 3178 geänderte Nummern. Mit der neuen Regel wären 244 zu setzen gewesen (234 tot, 10 Nachbartreffer), still falsch 0, Falschalarm 1.

**Offen: alles auf einmal umschreiben.** `node tools/mutationsanker.mjs --ankern --umschreiben` gibt jedem mehrdeutigen Anker einen `zeilentext` und zieht alle Nummern samt Namen nach. Erst danach ändert auch ein Verschieben über mehrdeutige Anker keine Liste mehr. Das ändert Hunderte Listen, also als eigener PR, wenn kein anderer offen ist, der Listen ändert.

Tests: `tools/mutationsanker-zeilentext.test.mjs`, `tools/mutationsanker-zeilen.test.mjs`; Mutanten `tools/mutationen/mutationsanker-zeilentext.json`.
