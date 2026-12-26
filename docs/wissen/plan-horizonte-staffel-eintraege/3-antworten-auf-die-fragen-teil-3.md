<!-- Fortsetzung von „3. Antworten auf die Fragen“ (Teil 3 von 5), Teil 1: 3-antworten-auf-die-fragen.md -->
### d) Plattform-Wege je Folgenbereich

Die Phase wandelt je Staffel [von, bis] (durchlaufend) in die Staffelzählung um und schneidet:

- **RTL+** `dubRanges` 1–136 (+137): je Staffel auf [von, bis] geschnitten, in Staffelnummern verschoben (Staffel 2: 46–89 → 1–44); `teilBereich` {von, bis} in Anbieter-Nummern (durchlaufend, `shared/types.ts:221–232`), `sharedWith` 4. Der Termin `pokemon-horizonte-s4-rtlplus` bleibt `firstEpisodeNumber` 137 in der Quelle (`streaming-nachtrag-2026.yaml`: RTL+ zählt durchlaufend) und wird in der Staffel zu Folge 1.
- **TOGGO** (`data/toggo.json`, `watchLinks[].toggo`): Blöcke tragen `staffel` und eigene Nummern je Staffel; die Phase verteilt sie nach `staffel` (Staffel 1: 11, 2: 44, 3: 46, 4: 1), der Link bleibt der Serienlink. `shared/kostenlos.ts` (`toggoFolgen`, Schlüssel `Staffel × 1.000.000 + Folge` nur bei mehreren Staffeln) sieht je Titel eine Staffel und fällt auf die einfache Nummer zurück; Wächter `check-horizonte-kachel.ts` deckt das heute mit 34 Fällen ab (Abschnitt f).
- **Netflix** „Staffel 1 Fg. 2–44“: nur Staffel 1 (`dubRanges` 2–44). Staffel 2–4 bekommen **keinen** Netflix-Weg (Netflix führt dort nichts); die Phase schneidet auf Schnittmenge und lässt leere Wege weg.
- **Super RTL / TOGGO plus (TV):** die Releases werden nach Folgennummer geschnitten (Staffel 1: 1–45, Staffel 2: 46–…); `episodeCount`, `episodeCountAssumed` und `zeiten` (Schlüssel = durchlaufende Nummer) werden je Teil neu gebildet; die Fortschreibung für die Zukunft läuft weiter über den Basistitel (TV-Sichtung ist an 158871 gebunden) und wird ebenfalls in der Phase aufgeteilt.
- **Prime:** im Bestand nicht vorhanden (kein Prime-Stream, keine Prime-Seite); nichts zu schneiden. Der Wächter hält fest, dass keine Staffel einen Prime-Weg ohne Beleg bekommt.
- **Eine Ausnahme von „kein Weg ohne Beleg“:** Ein Weg, dessen Bereich eine Staffel nicht trifft, entfällt (nicht „unbekannt“). Ein Weg mit Beleg für Folgen außerhalb jeder Staffel (zum Beispiel > 137 bei RTL+) erzeugt Fehler, nicht Stille (`stille-ausfaelle-verhindern`: jeder Verwerfungspfad zählt und meldet).

### e) Folgenzählung

- **Termin `pokemon-horizonte-s4-rtlplus`** (`firstEpisodeNumber` 137, `episodeCount` 1): in der Phase auf `firstEpisodeNumber` 1 umgerechnet (Staffel 4, `von` 137), `staffelFolge` ist dann überflüssig. Heute: `pipeline/bau/staffel-folge-termine.ts:8–18` (`schreibeStaffelFolgen`, TV ausgenommen) mit `shared/staffel-folge.ts`.
- **Stellen, die heute durchlaufend zählen** und danach je Titel zählen müssen:
  - `pipeline/bau/folgen-dateien.ts` (Folgenliste `f`/`de`/`s`, `zaehleFolgen`, `offeneStaffeln`, `mitStapelFolgen`; Abschnitt „Pokémon Horizonte“ in `datensatz.md ff.`);
  - `pipeline/lib/pokemon-staffeln.ts` (`ladeStaffelGrenzen`, `staffelListen`, `staffelEnden`, `letzteFolgen`);
  - `shared/logic.ts` (`stapelFolgen`, `deFolgenZahlText`, `offeneStaffelText`) und `shared/kostenlos.ts`;
  - `web/src/components/detail/folgen-staffeln.ts` (Reiter; bleibt für Pokémon 527 und die sieben anderen Mehrstaffel-Titel, entfällt für Horizonte, weil `s` dort leer ist);
  - `pipeline/lib/tv-termine.ts` (Sichtungszählung, `sichtungsZahl`) und `pipeline/lib/sichtungsfenster.ts`;
  - `build-share-pages.ts:196` (`staffelListen`).
- **Folgenliste je Titel:** `f` wird nach Bereich geschnitten und auf 1..n umnummeriert (Staffel 1: 45, 2: 44, 3: 33, 4: 0), `de` je Staffel `[[1,n]]`, `zaehlung.json` je Titel `[n, n, offen?]` (Staffel 4: `[1,1,1]`, offen bleibt). Der Kopf „Staffel 1–3: 136 Folgen · Staffel 4: 1 Folge“ (PR 4563) entfällt, weil jede Seite ihre eigene Zahl sagt.
