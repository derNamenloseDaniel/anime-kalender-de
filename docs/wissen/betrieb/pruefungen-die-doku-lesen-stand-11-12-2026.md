## Prüfungen, die Doku lesen (Stand 11.12.2026)

Anlass (nachgeführt 16.12.2026): Quelle 6 der Nacht 10./11.12.2026 (Analyse N-107, Auftrag B, Aufgabe N-112). Bei der Messung der Runnerzeit liefen sieben bis neun reine Doku-PRs der Nacht (Doku, Patchnotes, Skill-Markdown) die volle Prüfkette: geschätzt 210 bis 270 Runnerminuten von rund 2000, Schätzung, nicht je Lauf nachgerechnet. Am 11.12. entstanden Werkzeug und Inventar; **verdrahtet** ist der Schnellweg seit 16.12.2026 (Abschnitt davor), dabei wurde die Regel enger: nur Markdown, dafür auch Baum, Handgriffe, Agenten und Dirigent; Patchnotes fahren die volle Kette.

**Werkzeug:** `tools/pr-nur-doku.mjs <ref-a> <ref-b>` gibt `nur_doku=1` oder `nur_doku=0` aus, im Format von `tools/pr-nur-mod.mjs` (dessen `leseRaw` es mitbenutzt); die Regel steht im Abschnitt davor. Test: `tools/pr-nur-doku.test.mjs` (Regelfälle mit Gegenproben, echtes Wegwerf-Repo, auch flacher Klon, Gleichheit von Prüfliste und `DOKU_PRUEFUNGEN`), Mutationsliste `tools/mutationen/doku-weiche.json`.

**Zwei Dinge, die der Schnellweg beachten muss:**
- `data/patchnotes/` wird im Bau zur Patchnotes-Ausgabedatei (`pipeline/bau/13-9-patchnotes.ts`) und geht in die Datenbilanz ein. Darum zählt es nicht zur Doku-Regel (volle Kette bei Patchnotes im Diff); die Patchnotes-Prüfungen unten laufen im Schnellweg trotzdem mit (billig, lieber eine zu viel).
- `tools/pr-stufe.mjs` stuft Dateien unter `docs/` mit anderer Endung als Text und Bild (mockups mit Seitencode) höher ein, weil `docs/` einen Deploy auslöst. Die Regel zählt deshalb unter `docs/` nur Markdown.

**Inventar:** Eine Prüfung ist ein Eintrag aus `tools/check-logic-liste.txt` oder `tools/check-bestand-liste.txt` oder ein Test von `tools/tests-alle.mjs`. Sie „liest Doku“, wenn ihr Quelltext (ohne Kommentare) einen Doku-Pfad nennt, per `git ls-files` oder `git grep` alle getrackten Dateien auflistet oder ein Modul einführt, das den Patchnotes-Ordner liest (Muster in `tools/pr-nur-doku-inventar.mjs`). Messung am 11.12.2026 (Basis `origin/zug`): die erste, breitere Zählung nach dem Muster der Analyse (`git grep -l` über `tools` und `pipeline`) fand 194 Dateien, davon viele Erzeuger, Messwerkzeuge und Archiv; auf die Prüfungen der Kette eingeengt blieben 17 Einträge in der Liste und 56 Ausnahmen. Jeder Treffer wurde am Quelltext entschieden.

**Wächter:** `tools/pr-nur-doku-inventar.test.mjs` läuft in `check:tests` und wird rot, wenn eine Prüfung Doku liest und weder in `DOKU_PRUEFUNGEN` noch in `DOKU_AUSNAHMEN` (beide in `tools/pr-nur-doku.mjs`) steht, wenn ein Eintrag keine Prüfung der Kette mehr ist, wenn eine Ausnahme keinen Fund mehr hat oder wenn dieser Abschnitt eine Prüfung der Liste nicht nennt. **Grenze:** ein Pfad, der erst zur Laufzeit zusammengesetzt wird, fällt durch das Netz; so ein Leser kommt von Hand in die Liste (Beispiel unten: der Test der Privat-Schwarzliste für `.claude/`).

**Prüfungen im Schnellweg (`DOKU_PRUEFUNGEN`, `liest` in der zweiten Spalte):**
