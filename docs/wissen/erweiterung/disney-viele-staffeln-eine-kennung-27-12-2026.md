## Disney+: viele Staffeln, eine Kennung (27.12.2026)

**Anlass.** „Die Simpsons“ (-456) stand nach einem vollen Durchgang wieder auf der Prüfliste, 36 von 38 Staffeln offen. Der Beleg sagte „Folgen 1–25“ (Bestandslauf 52013422265), so lang ist die längste Staffel.

**Ursache.** Die Staffelliste der Meldung nannte keine Größe (`gesamt: null`): Die Erweiterung nimmt sie nur, wenn „Staffel N“ in der Seite an Platz N steht (`folgenDerSeite` in `disney-staffeln.js`). Der Einleser hielt das für eine Meldung von vor 4.24.15 und zählte je Staffel ab 1, alle auf dieselbe Kennung. Nachgespielt mit 36 Staffeln: Von fünf geprüften Formen der Meldung ergibt nur diese „Folgen 1–25“ und hakt trotzdem alles ab. Wie Disney+ die Staffeln wirklich reiht, ist nicht gemessen. Dasselbe Muster zeigen Futurama (1–20) und Timon und Pumbaa (1–39).

**Regel** (`pipeline/lib/cartoon-je-staffel.ts`): Bei Cartoons zählt die Staffelnummer. Jede Staffel bekommt nur ihre gemessenen Folgen, in durchlaufender Zählung unseres Titels.

- Zwischen zwei Staffeln wird nie gefolgert. Fehlt eine, bleibt sie ohne Aussage.
- Zählt Disney+ anders (Halbfolgen), gilt die Staffel, solange alle Folgen dasselbe sagen. Ja und Nein nebeneinander bleiben im Briefkasten.
- Geht die Summe auf und sind die Staffeln anders geschnitten, rechnet der bisherige Weg.
- Passen unsere Staffeln nicht zur Folgenzahl des Titels (Futurama: JustWatch 188, Titel 164), zählt TMDBs Schnitt.
- Anime mit einer Kennung: Ohne Staffelgröße wird ab Staffel 2 nichts zugeordnet (`versatzUnbekannt`).

**Abgehakt wird je Meldung**, nicht je Gruppe: Was keine Staffel fand, bleibt mit Grund liegen.

**Rest der Liste.** Ein Durchgang liest alle Staffeln der Seite. Was er nicht fand, führt Disney+ nicht; diese Staffeln warten 180 Tage (`REST_STAFFEL_TAGE`, Feld `staffelnGemessen` am Beleg). Danach schließt derselbe Durchgang sie erneut.

**Schon abgehakte Meldungen** der drei Serien liest der Bestandslauf einmal nach (`meldungen-nachlesen.ts`, `?alle=1`), bis der Beleg berichtigt ist. Ein neuer Durchgang ist dafür nicht nötig.

**Offen:** „Welpen Freunde“ und „Spielspaß mit den Welpen-Freunden“ teilen eine Disney+-Seite; die Meldung liegt weiter.

Tests: `pipeline/check-cartoon-je-staffel.ts`, `tools/disney-staffeln-eine-kennung.test.mjs`. Mutanten: `tools/mutationen/disney-staffeln-eine-kennung.json`.
