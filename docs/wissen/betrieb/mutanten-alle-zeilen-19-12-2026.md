## Mutanten über alle Zeilen einer Datei: `tools/mutanten-alle-zeilen.mjs` (19.12.2026, N-630)

`tools/diff-mutanten.mjs` mutiert nur die Zeilen eines Diffs. Wer eine ganze Datei prüfen will (Test schärfen, Altbestand), baute sich bisher einen eigenen Generator (N-605, N-609, N-619 je 10–20 Minuten). Das Werkzeug ersetzt ihn: es ruft `mutantenListe` mit allen Zeilen auf und fährt die Liste mit `tools/mutationslaeufer.mjs`.

- **Aufruf:** `node tools/mutanten-alle-zeilen.mjs <datei> [--tests <a,b,…>] [--fahren] [--frist <s>] [--json] [--aus <liste.json>]`. Ohne `--fahren` nur die Liste: Zahl, Tests, je Mutant `Datei:Zeile Art` und Anker.
- **Tests:** `--tests` gewinnt (`*.mjs`/`*.cjs` wird `node …`, `*.ts` wird tsx, alles mit Leerzeichen gilt als fertiger Befehl). Sonst Namens- und Gruppentest wie bei `diff-mutanten`, sonst alle Tests unter `tools/` und `pipeline/`, die die Datei importieren. Findet es keinen: Exit 2.
- **Fahren:** nacheinander (je Testsatz ein Läuferaufruf, nie parallel), `--timeout 20` je Test, Gesamtfrist `--frist` (Standard 1800 s; danach rückt der Läufer die Quelle zurück, der Rest heißt „ungeprüft“, Exit 2). Ausgabe `Überlebende: n von m`, je Überlebendem `Datei:Zeile Mutation`. Eine Sonde am Dateianfang meldet `ABBRUCH`, wenn der Test die Datei nicht lädt (Exit 2). Überlebende allein sind Exit 0.
- **Nur lesen:** schreibt nie in Quelltext, nur in die `--aus`-Datei (Läuferliste mit Kontrolle, Sonde und `tests`, bereit für `tools/mutationen/`). Nie hinter eine Pipe (`| head`, N-273). Rechenzeit grob 5 s je Mutant bei einem schnellen Test.
- **Während des Laufs nichts im Arbeitsbaum ändern:** die Arbeitsbaum-Wache des Läufers setzt neue und geänderte Dateien zurück oder löscht sie (N-630 verlor so zwei Bearbeitungen). Erst committen, dann fahren, danach weiterarbeiten.
- **Probe:** `shared/premiere.ts` ergab 12 Mutanten (wie PR 7342), 14 s Lauf.
