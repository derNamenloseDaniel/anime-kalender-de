<!-- titel: fix(umfang): Ratsche misst auf Zweigen gegen die Merge-Basis -->
<!-- zweig: fix/ratsche-summe -->

## Was

Auf einem Zweig gilt der Stand der Merge-Basis (`merge-base HEAD origin/main`) als Grenze der Überlänge-Ratsche statt der festen Zahl aus `umfang-grenzen.json`. Wer nicht wächst, geht durch (auch bei rotem main), wer wächst, nicht. Auf main, im Bestandsbau und ohne `origin/main` gilt weiter die feste Zahl; `--festschreiben` ist unverändert.

Anlass: Issue 5487. Drei Zerlegungen (5447, 5449, 5452) waren je unter 13234, zusammen 13325–13399; rotes main sperrte die Commits, auch senkende.

## Dateien

- `tools/umfang-basis.mjs` (neu): `grenzenAusBasis`, `basisCommit`, `liesAusCommit`, `dateienAusCommit`.
- `tools/umfang-basis.test.mjs` (neu): drei PR einzeln grün, zusammen rot (alt) bzw. einzeln rot (neu); rotes main lässt senkende Commits durch. Vor dem Fix rot (Modul fehlte).
- `tools/umfang-pruefen.mjs`: Prüfpfad nimmt die Basisgrenzen, Meldung nennt die Basis.
- `docs/wissen/betrieb.md`: Abschnitt mit Ansatzvergleich (a)/(b)/(c) und Restrisiko.

Grenzen werden nicht angehoben. Kein Umbau, nur Verhaltensänderung.

Patch Notes: keine – CI, Prüfwerkzeug ohne sichtbare Änderung für Besucher
