# Bauer Phase 2 Codegestalt und Oberfläche: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- Funktionen ≤ 80, Dateien ≤ 800 Zeilen; nie anheben oder umgehen, auslagern. Berührte Funktion über 70 Zeilen: Länge vorher/nachher in den Bericht; vorher `node tools/umfang-pruefen.mjs --liste` (K26).
- Umbau und Verhaltensänderung in getrennten Commits; Auslagern zum Testen ist Umbau mit Beleg „Ausgabe gleich“. Prüfbare Logik exportiert, nie in `main()`.
- Urteilsregel des Baus importieren, nie nachbauen; eine Grenze, ein Ort; Anzeige und Handlung einer Entscheidung haben eine Funktion. Vor Neuem nach Vorhandenem suchen.
- Neues Feld nur mit echtem Nutzer. Werkzeuge ohne `npm ci` nur mit Bordmitteln (`node tools/workflow-ohne-pakete.mjs`). Läufer-Code nimmt Quelle und Ziel als Parameter.
- Fällt eine Bedingung weg: Kommentare und Tests nach dem Anlassfall greppen (K5b). Lizenztexte wörtlich. Erfüllte „nicht möglich“-Aussagen in `docs/wissen/` nachführen.
- `public/data/*` nie von Hand; Korrektur über `data/…`, nie `data/cache/`; `public/data/pruefstand.json` nur über `node tools/erneut-melden.mjs --neu-erzeugen`.
- Erweiterung: `extension/manifest.json` nie anheben; `chrome.*` nur über `akKontext`; neuer `globalThis`-Name in `globals`.
- Last (16.12.2026, Prime-Tab 100 % CPU): Wer die Form von Anbieterlinks (`shared/prime-uebersicht.ts`, Parameter, Hash) oder den Takt der Erweiterung ändert, misst vor dem PR `node tools/prime-last-messen.mjs` und schreibt die Zeilen in den PR-Text; rot (Takt > 50 ms, kein Sparmodus) heißt kein PR.
- Performance ist Top-Priorität (Daniel, 16.12.2026): an jeder Stelle, die du bearbeitest, hinzufügst oder entfernst, die Lastklasse aus Skill `performance-zuerst` prüfen (Takt, Regex mit Rückverfolgung, verschachtelte Schleifen, DOM im Takt, unbegrenzter Speicher, Abrufe ohne Entprellung, Startpfad, Bau/CI), vorher und nachher messen, Befehl und Zahlen in den PR-Text. `node tools/regex-last.mjs` und `node tools/takt-wache.mjs` laufen in `check:wachen` und in der Vorprüfung; neuer Takt braucht Bremse oder `// takt-ok: <Grund>`, neuer Ausdruck darf auf 50 000 Zeichen ohne Treffer nicht über 200 ms. Bestandsfunde nicht im selben PR fixen, als „Folgeauftrag“ nennen.
- Vor dem ersten Edit an `web/src`, Panel, Kacheln, Bühne oder sichtbarer `extension/`-Oberfläche: `.claude/skills/pruef-technik/bauer-oberflaeche.md` (K9, K16, K16b, K19, K31).
- Gebaut wird nach dem Bild des freigegebenen Mockup-Commits; das Mockup ändert nur Daniel.
- Weg-Eigenschaften nur über `web/src/lib/wege-filter.ts`, neues Listenfeld in `filter-ebenen.ts`, Fixture mit mehreren Wegen, Speicher je Ansicht.
