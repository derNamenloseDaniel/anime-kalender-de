## D1-Schreibkontingent: übernommene Rohfolgen werden nicht neu geschrieben (12.10.2026)

**Anlass:** Stichprobe 12.10. 13:28 (300 heute geschriebene `prime_folge`-Zeilen ab 10:45Z): 223 gab es schon für dieselbe Seite und Nummer, 165 mit gleichen Sprachen, 166 davon bereits `uebernommen = 1`. Bis 11:28Z waren es 5.182 neue Zeilen. Ursache: Der Abgleich aus Migration 050 verglich nur offene Zeilen. Nach der Übernahme durch den Bau (`rohfolgenUebernommen` setzt `uebernommen = 1`) fand er nichts mehr und schrieb jeden Durchgang dieselben Folgen erneut (5 Zeilen je Rohfolge: Tabelle, `sqlite_sequence`, drei Indexe).

**Was jetzt gilt (`rohfolgen-abgleich.ts`):** Die Ladeabfrage holt offene **und** übernommene Zeilen (`id, hash, uebernommen, asin, gti, nummer`). Eine Rohfolge, deren Hash die **jüngste übernommene** Zeile derselben Folge (Asin, gti, Nummer) trägt, wird nicht geschrieben. Die jüngste, weil bei Rückkehr zu einem früheren Stand (A, B, A) sonst B bei „jüngste gewinnt“ (`fetch-rohfolgen.ts`, `folgen-je-folge.ts`) die Wirklichkeit überdeckte; dann kommt A wieder als neue offene Zeile. Ein geänderter Hash kommt wie vorher als neue offene Zeile, damit der Bau sie sieht. Offene Zeilen: unverändert (gleicher Hash bleibt, Rest gelöscht/eingefügt).

**Lesezeilen: keine mehr.** `prime_folge_seite` bzw. `_gti` lieferten schon vorher alle Zeilen der Seite (auch übernommene), `uebernommen = 0` war ein Filter dahinter; `rows_read` ist mit und ohne Filter gleich. Die Abfragen bleiben `INDEXED BY`; `EXPLAIN QUERY PLAN` (Test in `tools/worker-tagesdeckel.test.ts`): `SEARCH prime_folge USING INDEX prime_folge_seite (seiten_kennung=?)` bzw. `prime_folge_gti (gti=?)`, kein `SCAN prime_folge`. Kein neuer Index (jeder kostete eine Indexzeile je Einfügung).

**Gemessen (lokal, workerd/miniflare, `getPlatformProxy`, `meta.rows_written`/`rows_read` je Meldung; Prime-Seite mit 90 Rohfolgen, nach jedem Schritt alles auf `uebernommen = 1` wie nach dem Bau; vorher = Stand `9c3d10ddd`):**

| Meldung (alles übernommen) | vorher geschrieben | nachher geschrieben | vorher gelesen | nachher gelesen |
|---|---|---|---|---|
| gleiche Meldung erneut | 456 | 6 | 273 | 93 |
| andere Notiz, gleiche Folgen | 456 | 6 | 364 | 94 |
| eine Folge geändert | 456 | 11 | 455 | 97 |
| zurück zum alten Stand (A, B, A) | 456 | 11 | 546 | 99 |
| Netflix, eine Folge gleich erneut | 11 | 6 | 6 | 4 |
| Netflix, Ton geändert | 11 | 11 | 8 | 7 |

Die 6 Zeilen sind die Meldung selbst in `pruefung` (siehe unten) und der Tageszähler. Vorher wuchsen die Lesezeilen mit jedem Durchgang um die Folgenzahl (273, 364, 455, 546 …), weil jede Fassung als übernommene Zeile liegen blieb; nachher bleibt es stehen. Erste Meldung und Meldung bei offenen Zeilen unverändert (456 bzw. 0).

**Altbestand ohne Hash: einmaliges Neuschreiben, keine Migration.** Der Hash ist SHA-256 über die 17 Spaltenwerte mit sortiertem `roh`-JSON; SQLite in D1 kann das nicht nachrechnen, eine Migration könnte ihn nicht setzen. Übernommene Zeilen ohne Hash (alles vor Migration 050) zählen nicht als Vergleich; die Folge kommt einmal neu, wird vom Bau übernommen und trägt dann den Hash. Obergrenze: ein vollständiger Durchgang, rund 11.000 Rohfolgen (11.106 am 11./12.10.) × 5 = rund 55.000 Zeilen (**überholt 14.10.2026:** gemessen ersetzte der Altbestand nur etwa 4 %, der Rest war Neubefüllung, siehe „D1-Verbrauchsmessung“), verteilt auf die Tage der Durchgänge (Tagesdeckel 50.000 bremst mit 429; die Erweiterung wartet bis 02:00 MESZ) — Seiten, die heute schon mit Hash übernommen wurden, kosten 0. **Es gibt keine Migration; die Reihenfolge nach dem Merge lautet: Worker deployen (`cd worker && npx wrangler deploy --config wrangler.toml`), sonst nichts.** Der Worker läuft mit der Spalte `hash` aus Migration 050 (schon remote).

**`pruefung` hat dasselbe Muster — behoben am 12.10.2026, siehe den Abschnitt „Wiederholte Meldungen“ unten.** (Stand davor: dieselbe Meldung nach dem Abhaken schrieb eine neue offene Zeile, 5 Zeilen + Zähler = 6; 8.758 Aufrufe am 11./12.10. × 6 = rund 52.500 Zeilen.)
