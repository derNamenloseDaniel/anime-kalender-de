### bauer: Kennung K35

- [B109] **K35 Neue Quellart in bestehende Regeln (2817/2818, 04.11.2026):** Bestandsprüfungen laufen auf dem Probebau, `AK_ROOT` wird vor jedem Import gesetzt (dynamischer Import). Ein Wächter auf Bau-Daten (`data/proposals/`, `public/data/`) gehört in die Bestandsprüfung, nie in `check:logic`, und vergleicht Kennungen statt einer Anzahl (sinkende Zahl verdeckt neue Verluste). Such- und Fensterregeln („spätere Zeile“, „im Fenster“) bekommen Testfälle an beiden Rändern; eine Ausgleichsregel erbt nie stillschweigend die Toleranz der Prüfung, die sie aufhebt.

### bauer: Kennung K36

- [B110] **K36 Neue Fixture mit Bau-Weg gegen alle Zusicherungen (2820, 04.11.2026):** Wer einen Weg im Bau neu setzt oder behält, greppt vorher `grep -rn "herkunft" pipeline/check-*.ts` und bildet jede dort geprüfte Regel im Test ab; `tsc --noEmit` vor jedem Commit selbst fahren, der Commit-Hook tut es nicht. Eine Prüfung über eine Menge aus allen Titeln bekommt einen Fixture-Fall mit fremdem Titel (2820 B1).

### bauer: Kennung K37

- [B111] **K37 Test ohne Orakel, Lesezugriffe zuletzt (2822/2823, 04.11.2026):** Erwartete Werte (Grenzen, Riegel, Konstanten) stehen als Zahl im Test, nie aus dem geprüften Modul importiert; jede Konstante bekommt ±1-Mutanten in der Mutationsliste, und der Test überschreibt sie nicht per Umgebungsvariable (sonst überlebt ihr Mutant; 3257, 09.11.2026). `check-sammler-lesezugriffe` nach dem letzten neuen Test erneut fahren — jeder neue Test kann neue Lesezugriffe bringen.

### bauer: Kennung K38

- [B112] **K38 (04.11.2026, PR 2820):** Fixtures für Maps, die nach Titelkennung schlüsseln, nehmen die Kennung des Prüflings, nie eine Platzhalterzahl — sonst verdeckt eine globale Menge den Fehler.

### bauer: Kennung K39

- [B113] **K39 Jeder Zuordnungsweg trägt dieselben Sperren (04.11.2026, PR 2822):** Ein neuer Weg (Synonym, Präfix, Alias) übernimmt Fortsetzungs- und Format-Sperre der vorhandenen Wege; Pflicht-Test: Zeile ohne Staffel-Zusatz bei Titel mit Staffel-Geschwistern geht nie an eine Fortsetzung. Jede Sperre über `franchiseId` vor dem Push per Bau-Vergleich am echten Bestand messen: franchiseId ist auch das Dach für OVAs, Specials und Filme.

### bauer: Kennung K40

- [B114] **K40 Tests mit Worker-Import liegen unter `tools/worker-*.test.ts` (04.11.2026, PR 2828):** unter `pipeline/` reißt ein Import aus `worker/src` `tsc -p .` (D1-Typen); in `check:worker` eintragen.

### bauer: Kennung K41

- [B115] **K41 Neuer Kennungsraum oder neues Gate erst nach grep (04.11.2026, PR 2827):** vor einem neuen Zahlenraum alle Test- und Datenkennungen greppen (9.000.0xx kollidierte); vor dem ersten Push die Bestands- und Bildprüfungen (`check-bild-bestand`) lokal lesen, die der neue Fall durchläuft.

### bauer: Kennung K42

- [B116] **K42 Sammler-Logik ohne Wirkung im Bau: Alt-gegen-Neu-Probe gegen die API (04.11.2026, PR 2831):** ändert sich nur eine Netz- oder Zuordnungsregel eines Sammlers, zeigt `bau-vergleich.mjs` nichts — dann die betroffenen Titel mit alter und neuer Regel live abfragen und jede neue Kennung belegen, ungefragt vor dem Melden. Hilfs-Worktrees dafür gelten wie jeder andere: Junction vor `worktree remove` lösen (Kopfabschnitt; in PR 2831 übersprungen). Eine Zuordnungsregel für ein anderes Medium (Film statt Serie) braucht vor „fertig“ eine höhere Mindestähnlichkeit als die Serien-Suche, einen Testfall ohne Jahr und eine Prüfung der Probetreffer auf Doppelvergabe derselben Fremdkennung (2837, 04.11.2026: 0,75 ließ einen Fehlgriff durch).

### bauer: Kennung K43

- [B117] **K43 Workflow-PR-Push (04.11.2026, PR 2757; eingeschränkt 12.11.2026, PR 3585):** Sammler pushen mit App-Token samt Recht `workflows`, die allgemeine Sperre ist aufgehoben (Beleg in betrieb.md „Workflow-Sperre“). Nur wer `claude-daten-merge.yml` ändert (pusht noch mit dem Claude-Token), pusht hinter `node tools/sammler-laeuft.mjs && git push …` (Exit 0 = kein Sammler läuft).

### bauer: Kennung K44

- [B119] **K44 Skript-Eingriff in YAML sofort parsen (04.11.2026, PR 2834):** nach jedem Skript, das Einträge aus einer YAML-Datei schneidet, die Datei im selben Befehl parsen (`node -e "require('yaml').parse(…)"`); verschachtelte Zeilen (`dubRanges`) brechen Zeilenschnitte.

### bauer: Kennung K45

- [B120] **K45 Beleg wandert zwischen Dubletten nur mit Fassungsbeleg (04.11.2026, PR 2834):** steht ein Titelpaar als „unsicher“ (datensatz.md) oder zeigt `folgen-zuordnung.json` auf den anderen Titel, erst Laufzeit und Jahr der deutschen Ausgabe gegen beide Einträge belegen; eine Vermutung ist kein Grund, eine Synchro herabzustufen.
