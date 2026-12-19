<!-- Fortsetzung von „Codegestalt: Neues bekommt eine eigene Funktion (26.09.2026)“ (Teil 3 von 4), Teil 1: codegestalt-neues-bekommt-eine-eigene-funktion-26-09-2026.md -->
**Exit-Codes von `bau-vergleich.mjs` (12.10.2026):** 0 gleich, 1 verschieden, 2 Bau der Basis gescheitert, 3 Sperre belegt, **4 Konflikt**
bei der Übernahme der eigenen `data/`-Änderungen (nichts verglichen; Kandidat auf die Basis rebasen). Vorher endete der Konflikt als
unbehandelte Ausnahme mit Exit 1 und sah aus wie ein Unterschied im Ergebnis. Die Codes stehen in `tools/bau-vergleich-urteil.mjs`.
Bei Exit 2 nennt die Meldung seit 13.10.2026 die letzten ≤ 10 Fehlerzeilen des Basis-Baus (ohne Warnungen und Stack-Zeilen;
`tools/bau-vergleich-protokoll.mjs`, Test `.test.mjs`). Anlass: Eine rote Patch-Notes-Prüfung auf main (3 Highlights an einem Tag) kostete einen Bauer eine Stunde, weil nur „scheitert selbst“ dastand.

**Abstand und Sperre bei `bau-vergleich.mjs` (12.10.2026).** Ist die Basis kein Vorfahre des Kandidaten (Zweig hinter `origin/main` oder
auseinandergelaufen), steht vor dem Lauf und am Ende eine WARNUNG mit Zahl der fehlenden Commits und der Merge-Basis
(`tools/bau-vergleich-abstand.mjs`), bei „verschieden“ dazu, wie viele der Dateien die Basis seit der Merge-Basis selbst geändert hat.
Anlass: Prüfer verglichen gegen das wandernde `origin/main` und sahen 32 fremde Dateien (`public/data/synopses/*`). Regel bleibt:
zwei feste Hashes, bei einem Zweig hinter main gegen die Merge-Basis (`git merge-base`) oder erst rebasen. Die Sperre
(`tools/einzel-sperre.mjs`, auch `panel-vergleich`) nannte schon PID und Startzeit, aber nicht, was läuft; jetzt steht in der Absage und
in der Wartemeldung (sofort, dann jede Minute) PID, Startzeit, „vor N min“ sowie bei `bau-vergleich` beide Hashes und der Ort des
Halters (Vorgabe für andere Werkzeuge: Skript, Argumente, Arbeitsverzeichnis). Wer bei `bau-vergleich` wartet, steht in der Schlange (nächster Absatz); `panel-vergleich` bricht weiter sofort mit Exit 3 ab.
Eine Sperre mit totem Halter (PID lebt nicht) übernimmt der nächste Lauf mit Meldung. Seit 12.10.2026 räumt `bau-vergleich` nach der Sperre auch gesperrte `baum-*`-Worktrees, deren Ordner fehlt, selbst ab (`git worktree prune` lässt gesperrte stehen; Rest eines hart beendeten `worktree add`, Sperre „initializing“) — `tools/bau-vergleich-reste.mjs`, nur in der eigenen Ablage. Seit 06.12.2026 (E150) räumt es auch `baum-*`-Ordner direkt unter der Ablage, die älter als 24 Stunden sind (mtime; ein laufender Vergleich dauert unter einer Stunde): registrierte (entsperren, `rmSync`, `prune`) wie nicht registrierte; `bau-vergleich` und `panel-vergleich` rufen es mit `Date.now()`. Seit 06.12.2026 hat die Ablage eine Obergrenze (`tools/bau-vergleich-grenze.mjs`): Jede Ablage hält einen vollen Bau, ungeräumt lagen am 06.12.2026 1 011 Ablagen unter `$TMPDIR/bau-vergleich/` (Ordner 12 GB, davon 8,6 GB jenseits der neuen Grenze). Nach der Sperre bleiben die 50 jüngsten oder alle unter 14 Tagen (was mehr übrig lässt, nach mtime = zuletzt gebaut) und immer die beiden des laufenden Vergleichs; `baum-*` und Unbekanntes bleiben liegen.

**Warteschlange bei `bau-vergleich.mjs` (13.10.2026).** Wartende fragten bisher alle 5 s die Sperre ab, wer zufällig nach der Freigabe dran war,
überholte die Älteren: Katalog-Release dreimal, OG-Titel viermal Exit 3 ohne Vergleich; ein Bauer half sich mit einer Wiederholschleife ohne PID.
Jetzt legt jeder Wartende ein Ticket `bau-vergleich.warte-<Zeit>-<PID>` neben die Sperre in `tmpdir()`, nur das älteste Ticket darf die Sperre
nehmen (FIFO, `tools/einzel-sperre-schlange.mjs`). Die Meldung nennt „Platz N von M“ und den Halter, sofort bei jeder Platzänderung, sonst jede
Minute. Tickets hart beendeter Wartender (PID tot oder fremdes Programm) räumt der nächste Takt weg; reguläres Ende, SIGINT und SIGTERM löschen
das eigene. Frist 45 min (`FRIST_MS`), dann Meldung mit Platz und Halter und Exit 3; ein neuer Aufruf reiht sich hinten ein. Test
`tools/einzel-sperre-schlange.test.mjs` (echte Prozesse; ein Nachzügler, der 150-mal so oft fragt (Takt 10 ms gegen 1,5 s), bleibt hinter den Älteren; ein fälschlich gelöschtes eigenes Ticket legt der Besitzer am alten Platz neu an; mit
`if (!nimmSperre(…))` statt `platz === 1 &&` war er in 4 von 4 Läufen rot). Wartende Bauer brauchen weder Wiederholschleife noch „bei Exit 3 neu starten“.
