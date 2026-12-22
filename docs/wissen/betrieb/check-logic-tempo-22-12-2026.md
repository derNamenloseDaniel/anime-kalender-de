## `check:logic` auf die Hälfte: was je Lauf statt je Prozess entsteht (22.12.2026)

Anlass: Stundenläufe der Sammler brachen bei 600 s ab (Issue 7764, Abschnitt 8). Gemessen auf 4 Kernen: 432 s vorher, 208 bis 235 s nachher, gleiche 1210 Prüfungen plus eine neue.

- **Übersetzungs-Cache von tsx:** Er blieb kalt, weil Prozesse halb geschriebene Einträge lasen und löschten. `tools/tsx-tempo.cjs` schreibt sie in einem Zug, `waermeVor` (`tools/lauf-tempo.mjs`) übersetzt alle Prüfdateien vorab.
- **Prozessstart:** Die Prüfungen starten mit `--import tsx` statt über `tsx/cli`; ruft eine Prüfung selbst `tsx/cli`, spart der Vorlader den zweiten Node-Prozess. `import ts from 'typescript'` überspringt die Namenssuche (390 ms je Prozess).
- **Große Eingaben:** `pipeline/lib/lauf-speicher.ts` legt den Auszug aus dem aniSearch-Archiv und große YAML-Dateien einmal je Lauf ab (`AK_LAUF_SPEICHER`).
- **Pausen:** `sleep` wartet in `check:logic` höchstens 5 ms (`AK_PAUSE_HOECHSTENS_MS`). Prüft ein Test die Länge der Pause selbst, löscht er die Variable am Anfang.
- **Wächter mit Syntaxbaum:** erst am Text filtern, dann parsen. Schreibweisen mit `\u` und `\x` immer parsen.

Fallen: `module.registerHooks` und `module.register` vertragen sich in Node 22 nicht im selben Prozess („loadSync is not a function“); ein Haken im Vorlader darf nur in Prozessen mit tsx aktiv sein. Dauern auf geteilten Rechnern schwanken um 30 %: alt und neu abwechselnd messen.
