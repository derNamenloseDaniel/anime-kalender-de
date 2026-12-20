### bauer: Kennung K46

- [B121] **K46 Lockerung testet jede Teilbedingung allein (04.11.2026, PR 2834):** lockert ein Wächter eine Ausnahme mit mehreren Bedingungen (A oder B), braucht jede Bedingung einen Fall, in dem nur sie den Ausschlag gibt, dazu die Grenzwerte (≤ 0, leer); eine Zuordnung, die die Doku „unsicher“ nennt, wird nicht im PR entschieden, sondern herausgenommen und als Restfall gezählt.

### bauer: Kennung K47

- [B122] **K47 Ratsche im Bestandsbau braucht Luft (04.11.2026, PR 2837):** eine Grenze, die im Bau auf main läuft, steht nie genau auf dem Messwert — sonst macht der nächste neue Titel den Bestandsbau rot; Grenze am aktuellen main gebaut messen, mit Datenstand nennen und Luft oder Nachzieh-Regel festlegen. Wechselt eine Zuordnung die Art (Serie → Film), die Folgen für Bezugswege und Pillen (`03-reihen.ts`) als Bilanz von `titles.json` vorher/nachher belegen.

### bauer: Kennung K48

- [B123] **K48 Basisdatei vorab gegen main prüfen (04.11.2026, 2779):** Ein Wächter mit Basisvergleich prüft beim Entwurf mit `git log origin/main -- <datei>`, ob seine Grenzdatei auf main schon existiert; sonst gibt es in CI eine Runde nur für diesen Befund.

### bauer: Kennung K49

- [B124] **K49 Neuer oder häufigerer Worker-Cron (2958, 05.11.2026):** Die Bilanz im PR hat eine eigene Zeile CPU-ms je Aufruf, gemessen mit der echten Datei (Free-Limit 10 ms, `tools/kapazitaet-bewertung.mjs`), nicht nur D1 und Anfragen; große Listen vor teuren Zeitrechnungen billig vorfiltern (Datum).

### bauer: Kennung K50

- [B125] **K50 Rot-Probe gehört in den Bericht (3047, 06.11.2026):** Verlangt der Auftrag „vorher rot“, steht im Bericht die rote Ausgabe der neuen Prüfung gegen den alten Code (Datei per `git stash`/main-Fassung), nicht nur „neue Fälle grün“ — sonst prüft der Test womöglich nichts.

### bauer: Kennung K51

- [B126] **K51 Fehlerpfad bis zum Folgezustand (3254, 09.11.2026):** Ein Fehler- oder Wiederholungspfad wird bis zum Zustand danach getestet (nächste Einheit, jede Ausgabezeile genau einmal, Exitcode), jede Zeile des Pfads einzeln mutiert.

### bauer: Kennung K52

- [B127] **K52 Schalter-Standardwert (P3, 09.11.2026):** Jeder Schalter mit Standardwert bekommt einen Test, der ihn ohne Argument aufruft; nur so wird der Standard selbst rot, wenn er kippt.

### bauer: Kennung K53

- [B128] **K53 Regex umgeschrieben (P2c, 09.11.2026):** Nach dem Umschreiben einer Regex `grep -c` jedes Ankers in `tools/mutationen/` fahren; ein Anker mit 0 Treffern ist „Anker nicht gefunden“, nicht „rot“.

### bauer: Kennung K54

- [B129] **K54 Kleine Nachzüge (3184, 3079, 3197, 3200):** Zählskripte zählen gegen `public/data/titles.json`; `x.dub === true` nur über die Lesart-Helfer (`pipeline/check-dub-lesart.ts`, `docs/wissen/quellen.md`). `node tools/merge-verlust-probe.mjs` läuft nach dem Merge-Commit. Tests laufen nie gegen einen Bot-Pfad der Liste.

### bauer: Kennung K55

- [B130] **K55 Merge von main in einen Daten-Zweig (18.11.2026, PR 4156, Lehre 142):** Git führt YAML textuell konfliktfrei zusammen und kann trotzdem zwei gleiche Schlüssel ins selbe Mapping setzen. Nach jedem Merge von main, der `data/*.yaml` berührt, vor dem Push jede geänderte YAML mit `yaml.parse(text, { uniqueKeys: true })` lesen und jeden Titel des PR gegen main prüfen: Ist er dort inzwischen belegt, fällt er aus Zählung, Patch Note und Bilanz.

## pruefer.md
