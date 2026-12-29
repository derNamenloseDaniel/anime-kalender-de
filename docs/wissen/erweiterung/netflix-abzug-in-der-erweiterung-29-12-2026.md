## Netflix-Abzug in der Erweiterung (29.12.2026)

Zweiter Teil von Issue 8582: Sammeln und Zuordnen sind getrennt. Der Vertrag steht in `shared/netflix-abzug.ts`, Worker und Zuordner in [netflix-abzug-form-und-zuordnung-28-12-2026.md](../datensatz/netflix-abzug-form-und-zuordnung-28-12-2026.md). Hier steht, was `extension/netflix-abzug.js` tut.

**Was hinausgeht:** das Staffelmenü in seiner Reihenfolge (Wortlaut, Position, Folgenzahl) und je Netflix-Staffel (`seasonId`) alle Folgen mit Kennung, Nummer, Titel, Beschreibung, übrigen Feldern und Tonspuren. Unsere Staffel steht nie darin.

**Wann:**

| Stelle | Inhalt |
|---|---|
| nach dem Sammeln (`selbstSammeln`) | alle geladenen Staffeln, noch ohne Ton |
| nach jedem Lauf (`durchlaufStarten`) | die Staffeln, zu denen Ton dazukam |
| Staffel nicht erkannt (`randMelden`, `durchlaufMelden`) | sofort, anstelle der Einzelmeldungen |

Der Worker mischt je `seasonId`; eine Sendung trägt höchstens 150 Folgen, eine längere Staffel geht allein.

**Was sich im Durchgang ändert:** Eine nicht erkannte Staffel hält den Lauf nicht mehr an. Die Tonspuren werden gemessen, der Abzug geht hinaus, der Titel gilt als gemessen. Einzelmeldungen mit Staffel gibt es weiter nur, wo die Staffel feststeht. Kommt der Abzug nicht an, bleibt alles wie vorher: „Staffel nicht erkannt“, mit Grund offen, der Durchgang geht zum nächsten Titel.

**Fallen:**

- **Ladereihenfolge ist nicht Menüreihenfolge.** Miraculous (80164216) lädt 26, 12, 13, 13, 13, 13, 13, 27 Folgen, im Menü steht die Staffel mit 27 an sechster Stelle. `ueberschrift` trägt deshalb nur, was beim Klick auf genau einen Menüeintrag zu sehen war.
- **Menü nicht gelesen ist nicht „kein Menü“.** `menueLaenge` 0 hieße vollständig. Steht der Auswahlknopf da oder sind mehrere Staffeln geladen, nennt der Abzug mindestens deren Zahl.
- **Annahme überschreibt keine Messung.** Die Randprobe misst zwei Folgen und nimmt die übrigen an; `ton` sagt je Folge, was gilt.
- **Der Abzug darf nie stören:** eigene Fehlerbehandlung, 10 s Frist, keine Wiederholung, nichts am Tageslimit.

**Prüfen:** `extension/netflix-abzug.test.cjs` (Form, Ton, Versand), `extension/netflix-staffel-sicher.test.cjs` (ganzer Lauf mit Miraculous), Mutanten in `tools/mutationen/netflix-abzug-erweiterung.json`. Im Diagnosebericht steht jede Sendung als `worker-post` mit `abzug: true`.
