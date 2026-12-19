<!-- Fortsetzung von „3. Antworten auf die Fragen“ (Teil 4 von 5), Teil 1: 3-antworten-auf-die-fragen.md -->
### f) Wächter, die die Ein-Titel-Form festhalten

Der Bau darf nicht so gebogen werden, dass alte Wächter grün bleiben: Wo ein Wächter „ein Titel, vier Staffelreiter“ prüft, wird er **umgeschrieben**, nicht ausgenommen.

| Wächter | Hält fest | Entscheidung |
|---|---|---|
| `pipeline/check-horizonte-staffeln.ts` (122 Zeilen) | `s` [[1,1,45],…], Kopfzählung 137, `staffelQuelle`/`staffelBis` an 158871 | **umschreiben** zu `check-staffel-titel.ts`: vier Titel, je Folgen, je Kopf, je Kennung |
| `pipeline/check-horizonte-staffeln-bestand.ts` (50) und `-lauf.ts` (69) | Detaildatei 158871 trägt 4 Staffeln; „Staffel offen“ in `zaehlung[id][2]` | **umschreiben**: gegen Wikipedia/TOGGO je Staffel, Warnung bei neuer Staffel bleibt (dann Yaml-Zeile) |
| `pipeline/check-horizonte-kachel.ts` (109) | Kopf „Staffel 1–3 … Staffel 4 …“, TOGGO 136/137, og-Texte | **umschreiben**: Kopf je Titel, TOGGO je Staffel, og-Text ohne `staffelFolge` |
| `tools/mutationen/horizonte-staffeln.json` | 61 Mutanten gegen die alte Form | neu aufsetzen, Ziel: jede Zeile rot gegen die Basis |
| `pipeline/check-staffel-anzeige.ts:32,102–104` | Horizonte-Fall in `schreibeStaffelFolgen` | Fall anpassen (Termin ist Folge 1 des Titels) |
| `pipeline/check-pokemon-staffeln.ts:71–77` | Horizonte und ONA sind `eigenesWerk`, nicht in der Hauptserie | bleibt, erweitert um die drei Kennungen (zählen nicht zu „von 25“) |
| `pipeline/check-folgenzahl-offen.ts:42` | `offeneStaffeln` = genau 158871 | bleibt grün, weil Staffel 4 die Kennung behält; Aussage prüfen |
| `check-folgenzahl-sichtung.ts:39`, `check-folgen-wiki-versatz.ts:2`, `check-logic.ts:5080–5085,5160,5245` | Zuordnung/Sichtung/Wikipedia an 158871 vor dem Schnitt | unverändert (Phase läuft danach); Gegenprobe im Bau-Vergleich |
| `check-folgen-staffeln.ts`, `check-panel-eigenes-werk.ts` (alle 55 Handlisten-Kennungen) | Reiter-Komponente, Panelkopf | prüfen, dass Reiter für 527 bleiben und Horizonte keine zeigt; Liste um die drei Kennungen erweitern |
| `check:logic` Mehrfach-aniSearch/MAL (Abschnitt c) | gleiche Kennung bei mehreren Titeln nur mit Eintrag | um „abgeleitet über Yaml“ erweitern |

Neue Wächter: `check-staffel-titel.ts` (Bau auf echten Daten: vier Titel, Summen stimmen mit der Basis, jeder Termin genau einmal, `ev.id` unverändert, kein Weg ohne Bereich), `check-staffel-titel-bestand.ts` (gegen `public/data`).

**Stand 11.12.2026:** Gebaut ist `pipeline/check-staffel-titel.ts` (273 Zeilen) samt `pipeline/check-staffel-titel-termine.ts` (285) und den Kulissen `pipeline/lib/kulisse-staffel-titel.ts`, `kulisse-staffel-aufrufer.ts`, `kulisse-staffel-folgen.ts`. Nicht gebaut: `check-staffel-titel-bestand.ts` und `check-staffel-titel-daten.ts` (`git grep -l "check-staffel-titel-bestand\|check-staffel-titel-daten" origin/zug -- ':!docs'` ist leer). Die vier Horizonte-Wächter der Tabelle wurden nicht zu `check-staffel-titel*.ts` umgeschrieben: `check-horizonte-staffeln.ts` und `check-horizonte-kachel.ts` sind seit PR 4563 unverändert (die Ein-Titel-Form ist ihre eigene), `-bestand` und `-bestand-lauf` bekamen mit PR 4897 die Ein-Titel-Form zurück (`git log origin/zug -- <Datei>`). Zeilenzahlen heute: `check-horizonte-staffeln.ts` 122, `check-horizonte-staffeln-bestand.ts` 112, `-bestand-lauf.ts` 101, `check-horizonte-kachel.ts` 109 (die Zeilenzahlen der Tabelle 50 und 69 galten am 22.11.2026). `tools/mutationen/horizonte-staffeln.json` hat 79 Mutanten (Tabelle: 61).
