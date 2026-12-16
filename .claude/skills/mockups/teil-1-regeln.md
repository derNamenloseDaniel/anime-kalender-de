# Mockups auf der Bühne (Konzept freigegeben von Daniel, 11.10.2026) — Anlass und Regeln

Teil 1 von 3 des Skills `mockups`; Einstieg: [SKILL.md](SKILL.md).

# Mockups auf der Bühne (Konzept freigegeben von Daniel, 11.10.2026)

Anlass: Der HTML-Nachbau (`mockups/basis/`, `archiv/…/detail-panel.js`) driftete von der Seite, und die Palette im Navigator wirkte auf den Navigator statt aufs Mockup. Die **Bühne** (`web/buehne/`, Repo anime-kalender-de) rendert die echte App: echte Bauteile, echtes CSS, eingefrorene Fälle (`faelle.json`), fester Zeitpunkt, kein Netz. „Vorher" ist damit immer der Stand von `main`.

**Regel:** Ein neues Mockup ist eine kleine Datei `web/buehne/mockups/<name>.tsx` — nie ein HTML-Nachbau und kein Ausbau von `basis/`. `basis/` und `archiv/` bleiben lauffähig und über den Verlauf des Navigators erreichbar, bekommen aber nichts Neues. (Der Abschnitt „Mockups bauen auf `mockups/basis/`" im Skill `daniel-dateien-pflegen` gilt nur noch für diese Altbestände.) Die Regel steht seit 20.10.2026 auch in der Projekt-`CLAUDE.md`, damit jeder Agent sie ohne Auftragstext kennt (T-134 kam als HTML ohne Leiste in den Navigator, Daniel: „sieht losgelöst aus“). Geht ein Entwurf auf der Bühne nicht, ist das ein Auftrag, die Bühne zu erweitern, keine Ausnahme. **Erzwungen** wird es im Repo `ticket-board`: `pruefeNurBuehne` (`lib/mockup-buehne.mjs`, aufgerufen in `lib/cli-epic.mjs`) lässt `ticket epic-neu --mockup` für `anime-kalender-de` ab, wenn eine Mockup-Datei nicht unter `buehne/` liegt — vor Upload und Epic, Test `test/mockup-buehne.test.mjs`.

**Nur Echtdaten (Daniel, 23.11.2026):** Mockups zeigen nur Echtdaten aus Fällen und Datensatz, nie erfundene Titel, Staffeln, Texte oder Zahlen; verlangt die Idee eine Menge, die es echt nicht gibt, nimmt man den echten Fall mit der größten Menge und sagt im Bericht, was fehlt.
