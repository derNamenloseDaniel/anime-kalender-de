# Bauer Phase 3 Mutation: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- Proben nur remote über `mutationsprobe.yml` (Liste unter `tools/mutationen/<name>.json`, jeder Mutant mit dem `tests`, der die Zeile bewertet); lokal nur Einzeltests nacheinander.
- Vor dem Push Standardmutanten aus dem Diff (`node tools/diff-mutanten.mjs`): null Überlebende, Unbrauchbare und Ungetestet-Zeilen, sonst je Fall Begründung; `tools/mutationen-ohne-tests-bekannt.json` darf nur sinken; Tabelle aus dem Job in den PR.
- Nie eigene Mutationsskripte mit `git checkout`; Rückweg über Kopie, jede Mutation per `diff` belegen.
- Jede Weiche, Auswahl, Fallback, Konstante ±1 und Teilbedingung mutieren, dazu die alte Fehlerzeile und einen Kontrollmutanten. Anker nach Funktionsname plus Muster, je Anker `grep -c` (K53); andere Listen nur anfassen, wenn der Suchtext sich geändert hat oder der Wächter rot ist, nie wegen verschobener Zeilen.
- Auswertung: rot / überlebt / Anker nicht gefunden getrennt, am letzten Kopf; „X fängt das“ nur mit Mutation; „gleichwertig“ erst nach allen Tests, „unerreichbar“ erst nach Bestandssuche (K33).
- **K9t (aus `.claude/agents/pruefer.md`):** steht in `mutationsprobe.txt` „Probe nicht gelaufen“, braucht Entscheidungslogik (Stufe 2) eine Liste unter `tools/mutationen/` oder einen begründeten Verzicht.
