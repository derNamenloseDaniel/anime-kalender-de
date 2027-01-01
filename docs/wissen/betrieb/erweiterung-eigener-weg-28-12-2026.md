## Erweiterung: eigener Weg nach main, und Handstarts nehmen geplanten Fahrten nichts weg (28.12.2026)

**Entscheidung des Projektinhabers.** Die Grenze von 12 Auslieferungen je Tag gilt der Webseite, nicht der Browser-Erweiterung. Sie war als Takt gedacht: alle zwei Stunden eine Fahrt.

**Was gilt**

- Die Grenze zählt je Berliner Tag und beginnt um Mitternacht neu. `TAGES_GRENZE` bleibt 12.
- Ein PR, der nur die Erweiterung ändert, geht ohne Sammelzug und ohne Label `ausnahme` nach main. Er wartet nie auf die Grenze und zählt nicht hinein. Volle Prüfkette und Freigabe durch den Prüfer bleiben Pflicht, gemergt wird vom Nacht-Merger.
- Eine Fahrt nur mit Erweiterungs-Dateien zählt nicht und wird von der Grenze nicht aufgehalten.
- Ein Start von Hand wird abgewiesen, wenn danach nicht mehr jede ausstehende geplante Fahrt des Tages unter die 12 passt. Die Meldung nennt die Zahlen und die nächste geplante Fahrt.

**Nur Erweiterung** entscheidet allein `urteil` in `tools/pr-nur-erweiterung.mjs`: `extension/` ohne `extension/offene-*.js` und ohne `extension/manifest.json`, `docs/wissen/erweiterung/` samt Einstieg, Mutantenlisten, deren Ziele vor und nach der Änderung alle unter `extension/` liegen. Bei Umbenennungen zählen beide Namen. Leere oder unvollständige Dateiliste, Lesefehler oder Fork: nein, dann gilt der Zug.

**Den Zweig von `origin/main` schneiden, nicht von `origin/zug`.** Sonst trägt er die Fracht des Zugs mit nach main und zählt als nein. `pr-einreichen.sh` wählt die Basis selbst und nennt in diesem Fall den Befehl zum Umsetzen.

**Gemessen am Bestand** (1588 PR-Commits auf zug, 01. bis 28.12.2026): 77 berührten `extension/`, 20 davon hätten den eigenen Weg genommen, dazu einer nur mit Mutantenlisten. Weitere Pfade kamen nicht dazu: Übriges Markdown unter `docs/wissen/` hätte einen einzigen Erweiterungs-PR mehr gebracht. Die Bildprüfer der Erweiterung unter `tools/` änderten sich fast nur zusammen mit anderen Dateien. Häufigster Grund für nein ist `extension/manifest.json`: Eine neue Skriptdatei muss dort eingetragen werden.

**Wecker oder Hand?** GitHub zeigt keinen Unterschied: Lauf 52290383156 (Wecker, 12:00:08 UTC) und 52306622980 (Hand, 13:38:24 UTC) haben gleiches Ereignis, gleiches Konto und gleiche Eingaben. Darum setzt der Wecker die eigene Eingabe `ausloeser: takt`. Alles andere gilt als von Hand. Solange kein Handstart einen Platz nimmt, passt jede geplante Fahrt unter die Grenze, auch eine, die noch ohne die Eingabe startet. Ausnahme ist der Tag der Umstellung auf Winterzeit: Er hat 13 geplante Fahrten.

**Der 28.12.2026:** 7 Fahrten nach Takt, 5 von Hand (13:38, 15:34, 16:32, 17:17, 18:18 UTC), danach keine mehr bis Mitternacht. Mit der Regel wären alle fünf abgewiesen worden und 14, 16, 18, 20 und 22 Uhr UTC gefahren.

**Was ein Merge direkt auf main kostet**

- Läuft gerade die Kette einer Fahrt, fährt sie nicht ab („fremde Commits auf main“). Die nächste geplante holt es nach. So war es schon bei `ausnahme`.
- Die nächste Fahrt nimmt den Kettenweg statt des schnellen, etwa 30 Minuten.
- Ändert ein PR im Zug dieselben Zeilen, meldet `start` einen Konflikt, den jemand löst.

**Prüfkette, nicht geändert.** Sicher unbetroffen ist nur „Kette – Bau und Installation“: Der Seitenbau liest `extension/` nicht. Gemessen 305 s (Lauf 52370094538) und 328 s (52298379173). Der Job läuft neben längeren (371 s und 608 s), die Kette würde also nicht schneller, es sparte rund 5 Runner-Minuten je PR. Dafür müssten `scope`, `kette-urteil`, `pr-kette-schnellweg` und ihre Tests eine dritte Art „übersprungen ist in Ordnung“ lernen: eigener Auftrag.

**Eigenes Repo für die Erweiterung? Empfehlung: nein.**

- Prüflisten: Der Bestandsbau schreibt `extension/offene-*.js` (112 Commits auf main seit 01.12.). Er müsste in ein zweites Repo liefern, mit eigenem Zugang und eigener Sicherung.
- Version: Der Zähler nach dem Merge zöge mit um, das ist einfach.
- Tests: 77 Testdateien unter `tools/` und `pipeline/` lesen Dateien der Erweiterung. Sie prüfen, dass Erweiterung, Worker und Bau dieselbe Meldung meinen. Getrennt fiele ein Bruch erst nach dem Merge auf.
- Geteilter Code: Die Erweiterung kann nichts importieren und führt Kopien aus `shared/`. Ein Test hält beide gleich, das ginge nur noch mit einem veröffentlichten Paket.
- Gewinn: Den eigenen Takt hat sie jetzt schon. Von 77 PRs änderten 57 mehr als die Erweiterung und bräuchten künftig zwei PRs in fester Reihenfolge.
