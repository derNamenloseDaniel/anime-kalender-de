# Mutationsschleife, Fixtures, Aufräumen

*Teil des Skills `pruef-technik` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Fahren der Schleife und bei Kulissenzuständen.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

- **Mutationsschleife nur auf gesichertem Stand (Bauer 2520, 31.10.2026):** Vor einer Schleife mit `git checkout HEAD -- <datei>` prüfen, dass `git log -1` den WIP-Commit enthält und `git status` sauber ist; ein am Hook gescheiterter Commit (Fehler von `| tail` verschluckt) ließ die Schleife die eigenen Edits verwerfen. Commit-Ausgabe nie abschneiden.
- **Ausnahmen in einer Aufrufsuche sind die Lücke (Prüfer 2521, 31.10.2026):** Schließt eine Suche „wer ruft X auf“ eine Klasse aus (Tests, Konfigurationen, Globs, Template-Pfade), prüft der Test genau diese Klasse: ein fremder Test, `vite.config.ts` oder `tools/*bild*` in einem Workflow ist ein Aufrufer. Dazu eine Eigenschaftsprüfung über den Bestand.
- **Gecachter Zustand und neue Fixtures (Bauer 2521, 31.10.2026):** Baut ein Test einen Index (Kette, Map, Cache) einmal vorab, sehen später angelegte Fixtures ihn nicht, und der Fall bleibt still grün oder falsch; je Fixture-Satz den Index neu bauen und eine Gegenprobe sichern, dass der Fall den neuen Index wirklich nutzt.
- **Kulissenzustand vor dem zweiten Fall zurücksetzen (Prüfer 2986, 06.11.2026):** Teilen sich Fälle eine Kulisse mit Zustand (Bildlauf, Fokus, Zeitgeber), setzt jeder Fall den Ausgangszustand selbst zurück — `setContent` setzt `scrollY` in Chromium nicht zurück, der zweite Fall war still leer; Gegenprobe: Mutant „Warteschleife aus“ muss rot werden. Warten mit Frist bekommt einen eigenen Fristtest.
- **Mutante ohne Diff zählt nicht (Prüfer 2525, 31.10.2026):** nach jedem Einsetzen `git diff --quiet` prüfen und „KEIN DIFF“ ausgeben; sed-Quoting erzeugt sonst stille Null-Mutanten, die grün „überleben“.
- **Zeilenzustand braucht zwei Körperzeilen (Bauer 2591, 01.11.2026):** Ein Wächter, der über Zeilen Zustand führt (Heredoc, mehrzeilige Zeichenkette, Blockskalar), bekommt Testfälle mit mindestens zwei Körperzeilen; mit nur einer überlebt der Mutant „Zustand endet sofort“.

**Kein `commit -q` vor `reset --soft HEAD~1` (Bauer 2532, 31.10.2026):** Ein still gescheiterter Commit lässt das folgende `reset --soft HEAD~1` einen fremden Commit abhängen. Nach jedem Hilfs-Commit `git log -1 --format=%s` prüfen und erst dann zurücksetzen; Reparatur über `git reflog`.

**Mutationsskript räumt `.orig`-Reste selbst weg (Bauer 2526, 31.10.2026):** Wer Mutanten per Kopie `datei.orig` einsetzt, stellt im `finally` zurück und löscht die Kopie; vor dem Commit `git status --short | grep orig` muss leer sein.

**Mutanten an zerstörendem Code nur mit leerer Auswahl (Bauer, Bau von PR 3400, 10.11.2026):** Code, der Prozesse beendet, Dateien löscht oder nach außen schreibt, wird nur mit LEERER Auswahl mutiert, nie mit invertiertem Filter („Wurzel-Filter invertiert“ beendete echte fremde Prozesse); vor dem Lauf die Trefferzahl der Auswahl ausgeben und bei > 0 abbrechen. Bash-Hilfsfunktionen mit Pfaden mit Leerzeichen quoten (`"$1"`), sonst zeigt die Probe falsches Rot (Prüfung von PR 3398, 10.11.2026).

**Parser über Fließtext: Gegenprobe über alle Zeilen, nicht über die erwarteten Formen (Prüfer 3932, 15.11.2026):** Wer einen Parser über eine handgeschriebene Datei prüft (lehren.md, stand.md, Berichte), zählt nicht nur die Formen, die der Bauer nennt, sondern greppt jede Zeile, die ein Datum enthält, und listet die, die keinem Eintrag zugeordnet sind. Eine Handzählung nach derselben Annahme wie der Parser belegt nichts: In 3932 fielen 118 von 724 Lehren in fünf weiteren Formen durch, die Handzählung hatte denselben blinden Fleck.

**Rückrechnung vergleicht Ergebnisse, nicht Zwischenelemente (Prüfer 2532, 31.10.2026):** Bei Gleichstand (gleiches Datum) wählen alt und neu verschiedene Elemente mit gleichem Termin; verglichen wird der erzeugte Termin (Beginn, Ende, Status), sonst entstehen Scheinabweichungen.

- **Frist-Mutation (31.10.2026, PR 2533):** „Frist ignoriert“ überlebt, solange kein Testfall einen Befehl hat, der nach der Frist anders endet als in ihr — je Frist einen solchen Fall anlegen.
