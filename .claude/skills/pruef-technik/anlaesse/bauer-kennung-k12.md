### bauer: Kennung K12

- [B81] **K12 Daten:** Wertemuster des Quellfelds vollständig auszählen, jede Zuordnungsregel an einem echten Gegenbeispiel aus `public/data/titles.json` messen, Toleranzen zählen und jeden Fall prüfen (bringt sie keinen richtigen, entfällt sie), Termine an der Quelle selbst abrufen (Screenshots veralten), „fehlt in der Antwort“ ≠ „widerlegt“, Positionszuordnung Position für Position gegen die Anbieterliste, „Jüngstes je X“ an der echten Reichweite messen, Schlüssel mit mehreren Einreichern zuerst zählen; D1-Lesezeilen mit workerd messen (node:sqlite bricht nach `LIMIT` nicht ab); Datennachtrag an Altbeständen aus dem Stand zum Ereigniszeitpunkt (`git rev-list -1 --before=<Zeitpunkt> origin/main`), nie aus dem heutigen Plan; Testkennungen ab 900000; Erzeuger über `AK_ROOT` in Wegwerf-Ordner testen. Herkunft einer Kennung (Netflix-, Prime-ID …) per `grep -rl <kennung> data/` über alle Quellen-Caches suchen, bevor eine Quelle „die einzige“ heißt; widersprechen sich unabhängige Quellen, nichts umstellen, sondern Frage an den Dirigenten (1934, 24.10.2026: JustWatch und MOTN übersehen). Ein Matcher-Umbau (Teilstring → Gleichheit) rechnet alt gegen neu über die ganze echte Datei zurück, auch mit angehängter Zusatzquery und jeder Kennungsform (gti, Netflix-ID); jede Abweichung erklärt (2519, 31.10.2026). Zeitreihen aus `crunchyroll-dub.json` nur über Lesungen mit `katalog: de` bilden; leer und `us` zählen nicht als Deutsch-Nein (09.11.2026).

### bauer: Kennung K13

- [B82] **K13 Reihenfolge:** PR-Beschreibung, Doku-Zahlen und Kommentare mit Messwerten erst nach dem letzten Probelauf bzw. Codestand schreiben; neue API-Abrufe zuerst als Probelauf auf dem Zweig (23.10.2026, 1844 und 1846: je eine Prüferrunde nur dafür).

### bauer: Kennung K14

- [B83] **K14 Lint der berührten Dateien:** `npx eslint` auf jede berührte Datei (Erweiterung: `-c extension/eslint.config.mjs`; `tools/` und `pipeline/`: `-c eslint.mjs-skripte.config.js`, ohne `-c` meldet eslint dort grün, ohne zu prüfen — 15.11.2026, 3927); neuer `globalThis`-Name braucht seinen Eintrag unter `globals` (23.10.2026, 1851: Kette rot an `akNetflixEnde`). Bei Änderungen an `extension/` zusätzlich lokal `node tools/extension-tests.mjs` (23.10.2026, 1873); eine einzelne Testdatei nur mit `node --require extension/test-kontext.cjs <datei>`, bloßes `node` ist ohne `akKontext` rot (Lehre 136, 17.11.2026).

### bauer: Kennung K15

- [B84] **K15 Neue Feldausprägung:** Neuer Wert eines bestehenden Felds (`herkunft`, `zugang`, Kategorie) → vor dem Bauen jeden Leser des Felds per `grep` auflisten und je Leser entscheiden; ein Probebau mit `bau-vergleich` zeigt Folgen in `news.json` (23.10.2026, 1854: `herkunft: 'justwatch'` hätte eine rückdatierte Meldung und einen roten Bestandswächter erzeugt).

### bauer: Kennung K16

- [B85] **K16 Neue Route/Ansicht:** Route in `ansicht-bild.mjs` mitmessen (eigenes Werkzeug in `tools/` scheitert an der Pfadliste des Aussehen-Jobs im Workflow); Ablauflogik in reine Funktionen statt DOM-Tests; ein `absolute`-Hintergrund übermalt nicht positionierte Geschwister — Bilder beider Themen ansehen; Zeitgesteuerte Aktionen (Timer) brauchen den Testfall „Timer läuft, dann Zurück/Weg“, Tastenkürzel einen Modifikator-Guard; Planvorgaben zu Datenvolumen/Chunkgröße messen und bei Verfehlung als Bedingung für den Folge-PR in den PR-Text (24.10.2026, PR 1887).

### bauer: Kennung K16b

- [B88] **K16b Bilder ansehen, nicht nur messen (1931, 24.10.2026):** Wer Oberfläche ändert, öffnet die erzeugten Bilder (Read auf die PNG) je Breite und Thema und nennt im Bericht, was er gesehen hat; Messwerte (Überlauf 0, elementFromPoint) belegen Erreichbarkeit, nicht Aussehen. Kopfleiste und Leisten auch im Worst Case messen: Tablet-UA (iPad) mit Install-Knopf, gefüllte Suche — Desktop-Chromium allein zeigt handheld-only Elemente nicht (Prüfer 1931). Vor einem neuen Kopfknopf zuerst die Platzbilanz je Breite rechnen (Summe der Breiten gegen Viewport); Schmälern reichte bei 1931 nicht, erst Verlegen löste es. Die einmalige Installationsfrage (Modal) im Test wegklicken, sie überdeckt mit iPad-UA alle Klicks.

### bauer: Kennung K17

- [B90] **K17 Neuer Workflow (1992, 25.10.2026):** Vor dem ersten Push nach dem Namen eines vorhandenen Workflows greppen und jede Fundstelle mitziehen — mindestens `data/zugangs-register.json`, `LAUF_ARTEN` in `worker/src/lauf-sql.ts` (danach Worker-Deploy) und `tools/app-token-sperre`; die Laufstatus-App (`C:/code/ai/__assets/tools/lauf-status/index.html`) im Bericht nennen.
