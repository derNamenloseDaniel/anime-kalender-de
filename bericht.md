# Nachbesserung PR 5768 (adn-clannad), 03.12.2026

- Rot war nicht die Kennung, sondern `pipeline/check-patchnotes-vorrat.ts` (Exit 1): Vorrat-YAML hatte `text: Clannad: Staffeln …` unquotiert, „: “ bricht den Parser.
- Die Zeilen „Kennung doppelt unter den Einstiegen“ / „Bau abgebrochen“ sind erwartete Testausgabe von `check-empfehlung.ts` (Exit 0), im parallelen Lauf zwischen die Zeilen von `check-dub-lesart-faelle.ts` gemischt.
- Fix: `text` in Anführungszeichen, Commit 22c48b61 auf `fix/p-adn-clannad`, gepusht (ohne Force).
- Vorher/nachher: Vorrat-Check Exit 1 → 0; grün: check-adn-staffeln, check-dub-lesart-faelle (54/54), check-empfehlung, alle check-patchnotes*, `tsc --noEmit`.
- Kommentar „Nachbesserung“ auf 5768 über REST gepostet (`gh pr comment` scheitert an GraphQL-Sperre), nach dem Push statt davor.

## Rückblick
- gut: Log von hinten gelesen (Zusammenfassung „1 von 475 rot“) fand die Ursache sofort.
- schlecht: Die Dirigent-Vorgabe „einzige Fehlzeile“ führte auf eine Fährte, die nur interleavte Ausgabe war.
- unerwartet: Der Vorrat-Check zeigt den YAML-Fehler nur als Stacktrace, nicht als klare Meldung.
- Vorschlag: Vorrat-Check soll Parse-Fehler mit Dateinamen melden; Auftragsvorlage „Fehlzeile“ immer aus der Zeile „check:logic: N rot: - <Datei>“ nehmen, nicht per grep nach ✖.
- veraltet: `gh pr comment` in Cloud-Aufträgen (Auftragsvorlage) → `gh api …/issues/<n>/comments -F body=@datei`.
