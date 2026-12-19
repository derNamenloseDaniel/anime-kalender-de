## 2. Ansätze im Vergleich

Messgrundlage: Dateien, die `158871` nennen (`git grep -l 158871`): 28 unter `data/`, 9 unter `pipeline/`, 5 unter `docs/`, 1 unter `web/`, `worker/` und `shared/` zusammen; dazu `public/data` (Ausgabe).

| | **A: späte Ableitung im Bau (Empfehlung)** | **B: Handdaten je Staffel** | **C: frühe Ableitung (nach Titelbau)** | **D: nur Oberfläche (Ist, PR 4403)** |
|---|---|---|---|---|
| Idee | Eine Phase nach Phase 11 schneidet Titel, Releases, Termine, Streams, Folgenliste (Abschnitt 1) | Je Staffel ein Eintrag in den Handdateien (`eigene-titel.yaml`-Muster) mit eigener Kennung, Sammler pro Kennung | Die drei Zusatztitel entstehen direkt nach `02-titel`, alle Phasen laufen je Titel | ein Titel, Reiter je Staffel |
| Betroffene Dateien (geschätzt) | neu `pipeline/bau/staffel-titel.ts` (+ `staffel-titel-streams.ts`), `phasenfolge.ts` +3, `folgen-dateien.ts` ~+25, `horizonte-staffeln.yaml` +Kennungsfeld, `pokemon-staffeln.ts` ~+15, Wächter neu/umgeschrieben | ≥ 12 Handdateien je Staffel, TOGGO-/TV-/Wikipedia-Sammler lernen neue Kennungen, `dub-confirmed`/`urteile` geschnitten | Zuordnung, JW, TMDB, CR-Abgleich laufen 4-mal, Plattformserie müsste je Staffel eindeutig zugeordnet werden | bereits gebaut |
| Zeilenaufwand (geschätzt) | Phase 150–220, Umbau Folgenliste 25, Daten 20, Wächter 300–400 | Daten 300+, Sammler 150+, Wächter 200 | 400+, hohes Risiko | 0 |
| Plattformserie = Franchise | bleibt: Wege werden nach dem Bau über `sharedWith`/`teilBereich` je Staffel eingegrenzt | muss je Staffel von Hand belegt werden | genau der Fall, den PR 4403 verworfen hat (Serienkennung zeigt auf mehrere Titel, `bewerteTreffer` müsste eine Staffel wählen) | nicht berührt |
| Handdaten, Sammler | unverändert (Kennung 158871) | vervierfacht | vervierfacht | unverändert |
| Wartung bei Staffel 5 | eine Zeile in der Yaml | vier Dateien | Yaml und Zuordnung | Yaml |
| Daniels Anforderung (eigene Titel) | erfüllt | erfüllt | erfüllt | **nicht erfüllt** |
| Hauptrisiko | Termin-Kennungen (UID), Meldungen, Sortierung der Reihe | Pflegeaufwand, Drift zwischen den Kopien | Fehlzuordnung der Plattformserie | Daniel nimmt es nicht ab |

**Schnellweg-Messung für A** (Skripte `m.mjs` … `m5.mjs` im Scratchpad, Funktionen und Dateien direkt auf `public/data`, 22.11.2026): Alles, was die Phase braucht, steht im gebauten Titel schon staffelgenau da. Die TOGGO-Blöcke tragen `staffel`; die TV-Termine tragen die durchlaufende Folgennummer; die Streams tragen `dubRanges`; die Handdatei trägt die Grenzen. Das Ergebnis eines trockenen Schnitts:

| Staffel | Folgen (eigene Zählung) | Folgenliste `f` | TV-Termine (je Sender) | RTL+ | Netflix `dubRanges` | TOGGO-Blöcke |
|---|---|---|---|---|---|---|
| 1 | 1–45 | 45 | 45 | 1–45 (aus 1–136) | 2–44 | 11 |
| 2 | 1–44 (durchlaufend 46–89) | 44 | 13 (Folge 46–58) | 1–44 (46–89) | — | 44 |
| 3 | 1–47 (durchlaufend 90–136) | 33 | 0 | 1–47 (90–136) | — | 46 |
| 4 | ab 1 (durchlaufend 137) | 0 | 0 | 1 (137) | — | 1 (ab 27.11.2026) |

Die Summen stimmen mit den Ist-Werten überein (Termine 58 + 58 + 1 = 117, TOGGO 11 + 44 + 46 + 1 = 102 Blöcke). Wegen Rundung der Messung: die Blockzahlen je Staffel sind **Blöcke**, nicht Folgen (TOGGO schaltet in Paketen frei).

**Offen im Schnellweg:** Die TV-Folgenummern kommen aus der Sichtung (`data/tv-programm.json`, `sendungen`); der Schnitt bei 45/46 nimmt an, dass die Nummern **durchlaufend** sind (am 07.11.2026 steht „46“ bei Super RTL). `staffel-folge-termine.ts:11` lässt TV-Termine bei der Staffel-Anzeige bewusst aus („tv.de eigene Nummern, niemand hat gegen die Grenzen geprüft“). Bevor die Phase Termine nach Nummer schneidet, muss Schritt 1 diese Annahme an den echten Sichtungen belegen (Gegenprobe: Folgentitel der Sichtung gegen Wikipedia-Titel an den Grenzen 45/46, 89/90).
