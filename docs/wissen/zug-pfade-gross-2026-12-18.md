# zug-Tor bei großen PRs (18.12.2026)

## Anlass und Ursache

PR 7072 (Doku-Aufteilung, über 300 Dateien) musste am 18.12.2026 zweimal zug nachziehen (21:47, 22:33), beide Male ohne gemeinsame Datei mit zug; jedes Mal kostete das eine volle Kette plus Prüferlauf. Ursache: `zugAbstandVon` (`tools/pr-nachrechnen-zug.mjs`) liest die PR-Dateien aus REST `compare/zug...<kopf>`, das höchstens 300 Dateien liefert. Bei 300 und mehr war `pfade` und damit auch `basis` null, `zugStandAmKopf` meldete `ueberschneidung: null`, und das Tor sperrte mit „Überschneidung unlesbar“.

## Regel seit dem Fix

- `zugAbstandVon` behält die Merge-Basis, sobald sie ein SHA ist, auch bei unlesbarer Dateiliste.
- Ist die Liste unlesbar, liest `prPfadeSeit(basis, kopf)` die PR-Seite über git im Klon (`git diff --name-only --no-renames <basis> <kopf>`; im flachen Checkout Basis und Kopf mit Tiefe 1 holen, wie `zugPfadeSeit` für zug). Frist über `gitLokal` (60 s je Aufruf).
- Ist die Liste lesbar (unter 300), bleibt es beim compare: kein zusätzlicher git-Aufruf.
- Fail closed: git scheitert (z. B. Kopf eines Forks nicht holbar) oder liefert eine leere Liste, bleibt `ueberschneidung: null`, das Tor sperrt wie bisher. Bei echter Überschneidung nennt der Grund die Dateien, das Tor bleibt zu.
- Aufrufer: `tools/nacht-merger-welt.mjs` (`hinterZugFeld`, Nacht-Merger) und `zugSperre` (`pr-nachrechnen`, `pr-mergen`) rufen dieselbe Funktion `zugStandAmKopf`; beide profitieren ohne eigene Änderung.

## Prüfung

Test: `tools/nacht-merger-ueberschneidung.test.mjs` (compare ohne Liste, git ohne Schnittmenge → `[]`; mit Schnittmenge → die Datei; Kopf nicht holbar → null). Mutanten: `tools/mutationen/pr-nachrechnen-zug-gross.json`.
