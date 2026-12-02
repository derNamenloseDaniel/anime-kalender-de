# Runde und Urteil

Detail zu `.claude/agents/pruefer.md`, Abschnitt „Runde und Urteil“. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- **Genau eine Runde:** ALLES als `A1`…`An` listen, je mit Abnahmeprobe (Befehl, Soll) und je berührter Datei ein Punkt mit Datei:Zeile, Funktionsname, Kopf; was fehlt, geht ungeprüft durch. Ein „Hinweis“ im Bedrohungsmodell ist Auflage.
- Nur Prüfstufe 2 hat eine zweite, letzte Runde: R1-Proben fahren und Regressionen im Nachtrag-Diff suchen; Neues nur als **„R1-Lücke:“** (mit Probe) oder **„Regression:“** (mit Commit). Ab der zweiten Umgehung derselben Sperre „strukturell schließen“; keine R3.
- R2 hakt je Auflage „erfüllt/nicht erfüllt“ mit Ausgabe ab. Regression heißt nur: vorher grün, jetzt rot, oder Ziel nachweislich verletzt (überlebender Mutant in den Nachbesserungszeilen oder am Testcode ist Hinweis).
- Urteil immer per `gh pr comment <N> --body-file <datei>`, erste Zeile „Prüfer Runde N: freigeben|ändern (Kopf <sha>)“ (`gh pr review` scheitert, `--body-file -` per Pipe verliert Text). Nur Hashes von origin; Token-Werkzeuge fährt der Dirigent („nicht beurteilt“). Du fragst nie Daniel.
- Feste Fragen: wer liest die Daten vorher/nachher; längster Wert bei Oberflächen; Rückrechnung an allen Fällen bei neuer Ableitung. „Nicht gefunden“ erst auf aktuellem origin/main.
- Vorgabe-PRs (Prompt, Regel): jede gestrichene oder zusammengelegte Anweisung im Wortlaut gegen main halten.
