## D1-Lesezeilen: offene Rohfolgen, Abhaken und rote Bauten (28.12.2026)

**Anlass:** Der Worker antwortete am 28.12.2026 um 23:14 mit „Tageslimit erreicht“. Es war der eigene Deckel (`DECKEL_LESEN`, 3,0 Mio.; Zähler `schreib_tag.gelesen` 3.000.112), nicht das Kontingent von D1: `d1 insights` nannte 3.374.327 gelesene Zeilen für den UTC-Tag. Am 22.12. waren es 902.711.

**Größte Leser des Tages** (`wrangler d1 insights`, 1340 Minuten):

| Abfrage | Aufrufe × Zeilen | Summe | Ursache |
|---|---|---|---|
| offene Rohfolgen aus `pruefung` | 21 × 23.947 | 502.889 | kein Index auf `roh_uebernommen`, jeder Bau durchsucht die Tabelle |
| offene Rohfolgen aus `prime_folge` | 44 × 10.111 | 444.918 | rund 16.000 bleiben offen und werden bei jedem Bau neu geholt |
| alle Rohfolgen aus `prime_folge` und Titelzeilen | 39 × 9.659, 19 × 10.850 | 582.884 | rote Bauten: Der 6-Stunden-Stempel gilt erst nach einem grünen Commit |
| offene Meldungen (zwei Abfragen) | 17 × 13.367, 12 × 13.677 | 391.369 | darin rund 11.240 verdrängte Altzeilen, die nie abgehakt wurden |
| Meldungen abhaken | 9 × 12.562, 1 × 11.937 | 125.001 | Index auf `uebernommen` statt der Kennung |

**Was jetzt gilt:**
- Migration 069: Teilindex `pruefung_roh_offen (id) WHERE roh_uebernommen = 0`. `ORDER BY pruefung.id` statt `ORDER BY id`: `id` meinte den Ausgabenamen `id + ?2`, also sortierte SQLite alles, bevor `LIMIT` griff.
- `abhakAnweisungen` schreibt `+spalte = 0`: Das `+` nimmt der Spalte den Index, gelesen werden nur die genannten Kennungen.
- `alle-*` und `pruefung-alle-*` gelten nach einer Meldung noch 3 Stunden (`FRIST_ALLE_MS`, vorher 10 Minuten). Ein grüner Bau holt sie ohnehin höchstens alle 6 Stunden.

**Erwartung:** rund 0,6 Mio. Zeilen weniger an einem Tag wie dem 28.12., dazu rund 80.000 je rotem Bau. Nachmessen mit `d1-verbrauch.yml` am ersten vollen Tag nach der Auslieferung.

**Offen:** die 16.000 offenen Rohfolgen (nur Neues holen, Altes erst nach einer Änderung an Zuordner oder Bestand) und die Altzeilen.

Wächter: `tools/worker-abhaken.test.ts` (Lesepläne an den echten Anweisungen), `tools/worker-export-marke.test.ts` (Frist).
