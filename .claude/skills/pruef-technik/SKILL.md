---
name: pruef-technik
description: "Vor jeder Mutationsprobe (Bauer, Prüfer): Basislauf, Formelvariablen, Grenzen, neue Exporte, Mutationsliste; dazu Rückrechnung neuer Ableitungsregeln und Bedrohungsmodell bei Wächtern."
---

# Prüftechnik (aus der Auftragsvorlage, 20.10.2026)

Ergänzt die Klasse K1 in `bauer.md`/`pruefer.md`; Anlässe stehen in `lehren.md`.

## Wann

Vor jeder Mutationsprobe (Bauer und Prüfer), beim Schreiben einer Mutationsliste, bei neuen Wächtern, Zählern und Ableitungsregeln.

## Schritte

1. **Basislauf:** zuerst ein grüner Lauf des unveränderten Codes.
2. **Mutationsliste:** der Bauer legt sie selbst an, je `filter(`, `&&` und Vergleich eine; sie deckt den ganzen Diff, jede Variable einer Formel, jede Grenze, jeden neuen Export.
3. **Je Mutant:** genau eine Stelle ändern, `git diff --quiet` prüfen (Mutante ohne Diff zählt nicht), nur gegen den gezielten Teiltest laufen lassen, danach aus der Kopie zurücksetzen.
4. **Pflichtprobe:** jeder neue Test läuft gegen die Basis und ist dort rot.
5. **Überlebende:** klären, nicht als „gleichwertig“ wegschieben; der Prüfer wiederholt die Mutation selbst.
6. **Neue Ableitungsregel:** Rückrechnung; **Wächter:** Bedrohungsmodell im Auftrag.

## Harte Regeln

- Kein `timeout` und kein Bash-Zeitlimit um ein Mutationsskript (Quelldatei bliebe mutiert); mit `run_in_background` und ohne Frist laufen lassen.
- Zurücksetzen nur aus einer Kopie im Scratchpad, nicht per `git checkout` über eigene Änderungen.
- Anker samt Anführungszeichen, Treffer zählen; nie `|` als Trenner im Mutationsskript.
- Der Prüfer übernimmt kein „der Test fängt X“ ungeprüft.

## Teile

- [mutationsproben-grundregeln.md](mutationsproben-grundregeln.md) — Basislauf, kein Zeitlimit, Kopie, Anker, Teiltest, Mutante greift, Formeln, Sonderzeilen
- [gegenproben-grenzen-exporte.md](gegenproben-grenzen-exporte.md) — Fixture verdeckt Zweig, Gegenprobe erreicht Zweig, Grenzen, Zeilenanker, neue Exporte, Liste deckt Diff
- [netze-pflichtprobe-workflow-tests.md](netze-pflichtprobe-workflow-tests.md) — zwei Netze, Tab-Komponenten, Pflichtprobe gegen Basis, Git-Zustand, Workflow-Tests, process.exit, Ratsche
- [mutationsliste-und-oberflaechen.md](mutationsliste-und-oberflaechen.md) — Listenregeln (je Weiche ein Mutant, Parser, Trenner, Vorrang), Oberflächen, Datenzugriff, Rückrechnung
- [bedrohungsmodell-und-bestandswaechter.md](bedrohungsmodell-und-bestandswaechter.md) — Bedrohungsmodell, Bestandswächter-Mutanten, fail-closed, Wächter ohne Nachrechnen, Lader
- [quelltext-attrappen-zaehler.md](quelltext-attrappen-zaehler.md) — Quelltext per Regex, Attrappen/cwd, Komponenten-Handler, Zähler, Löschexperiment, Parser fremder Seiten
- [mutationsschleife-und-fixtures.md](mutationsschleife-und-fixtures.md) — gesicherter Stand, Aufrufsuche, gecachter Zustand, Mutante ohne Diff, Reste wegräumen, Parser über Fließtext
- [laeufer-sonden-coverage.md](laeufer-sonden-coverage.md) — nie `--test true`, Überlebende maschinenlesbar, Coverage-Vorfilter, AK_ROOT, Uhr vorstellen
- [altfaelle-ratsche-gegenfaelle.md](altfaelle-ratsche-gegenfaelle.md) — Permutationstest, Altfallliste mit Frist, Nachbar-Titel, Ratsche, Regel streichen, Normalisierung
- [basis-abweichung-und-filter.md](basis-abweichung-und-filter.md) — Basis-Abweichung, Schreibweisen, Reihenfolge-Wächter, Rückruf-Parameter, Datumsfilter, `mergeable`
- [bauer-daten.md](bauer-daten.md) — Pflichtlektüre des Bauers bei Daten, Wegen, Belegen, Sammlern (K12), ausgelagert aus bauer.md (vorhanden)
- [bauer-oberflaeche.md](bauer-oberflaeche.md) — Pflichtlektüre des Bauers bei web/src, Panel, Kacheln, sichtbarer Erweiterung (K9, K16, K19) (vorhanden)
- [bauer-tests-zeit.md](bauer-tests-zeit.md) — Pflichtlektüre des Bauers bei Zeit, Fristen, Schwellen in Tests und Wächtern (K6, K30, K52) (vorhanden)
- [anlaesse.md](anlaesse.md) — Archiv der Anlässe und des alten Wortlauts von bauer.md und pruefer.md, nach Kennung K<n> gruppiert (vorhanden, 213 KB: nie ganz lesen, mit `grep -n "^## "` suchen)
