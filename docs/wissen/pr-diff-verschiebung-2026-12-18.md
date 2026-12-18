# Reine Verschiebung im PR-Diff (18.12.2026)

*Werkzeug: `tools/pr-diff-verschiebung.mjs`, gerufen von `tools/pr-diff-bauen.mjs`; Tests und Mutationsliste: `tools/pr-diff-bauen.test.mjs`, `tools/mutationen/pr-diff-verschiebung.json`.*

## Anlass

PR 7072 teilte `docs/wissen/betrieb.md` (711 KB) in 297 Teile. Jede Teilzeile war eine entfernte Zeile aus `betrieb.md`; der Diff war trotzdem über `GRENZE_GESAMT` (400000 Byte), der Zustand `unvollstaendig`, das Urteil zwingend „aendern“. Jeder weitere Aufteil-PR (59 Wissensdateien über 5 KB) hätte dasselbe getroffen.

## Regel

- Nur wenn der Diff nach allen anderen Schritten noch über der Grenze ist (kleine PRs zeigen jede Zeile).
- Positivliste: `docs/**/*.md` und `.claude/{baum,skills,handgriffe}/**/*.md`. Nie `.claude/rules/`, `.claude/agents/`, `.claude/commands/`, `CLAUDE.md`, Code, Workflows, Daten (immer geladene Regeln dürfen nicht unsichtbar umziehen).
- Ziel (Datei ohne entfernte Zeilen): jede hinzugefügte Nicht-Leerzeile steht exakt (kein Trim, `\r` zählt) als entfernte Zeile in einer anderen Datei der Liste; jede entfernte Zeile wird einmal verbraucht. Bis zu 4 Zeilen (je ≤ 400 Byte) ohne Gegenstück bleiben sichtbar in der Stub-Zeile (Titel, Rück-Link, umgerechneter Link aus `tools/wissen-aufteilen.mjs`); mehr oder längere: Datei bleibt voll.
- Quelle: nur die von gestubbten Zielen verbrauchten (und leeren) entfernten Zeilen fallen weg; Rest und alle hinzugefügten Zeilen stehen in der Stub-Zeile.
- Ein Stub entsteht nur, wenn er kürzer ist als der Abschnitt. Die Zeilenzahlen müssen mit `additions`/`deletions` der API übereinstimmen (sonst Diff abgeschnitten, Datei bleibt voll).

## Bedrohungsmodell

Ein Stub verbirgt nie eine Zeile, die an der Basis nicht stand (Multiset gegen entfernte Zeilen). Nicht erkannt: Reihenfolge und Zusammenhang (Zeile wandert in einen anderen Abschnitt, Code-Zaun springt um). Darum die enge Positivliste.

## Messung an PR 7072 (Kopf e0daf4c3, Basis d529318c)

Vorher `unvollstaendig` (gekürzt auf 400000 Byte); nachher `ok`, 254494 Byte, 285 Dateien gestubbt (284 Teile und `betrieb.md`), 13 Teile (Verzeichnisse, Einleitung, umgeschriebene Sätze) und alle 26 Dateien außerhalb des Teile-Ordners von `betrieb.md` vollständig.
