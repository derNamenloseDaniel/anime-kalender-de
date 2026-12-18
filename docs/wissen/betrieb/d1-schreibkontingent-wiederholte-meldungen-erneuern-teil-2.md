<!-- Fortsetzung von „D1-Schreibkontingent: wiederholte Meldungen erneuern höchstens die vorhandene Zeile (12.10.2026)“ (Teil 2 von 2), Teil 1: d1-schreibkontingent-wiederholte-meldungen-erneuern.md -->
**Lesezeilen-Posten vom 12.10.2026 (`wrangler d1 insights`, 24 h, rund 7,8 Mio.) und ihr Bezug zu diesem Abschnitt:**
- `SELECT folge_nr, staffel, folge, MAX(gemeldet_am) … WHERE url = ?` (`pruefung-gemeldet.ts`, 35.742 Aufrufe, 1,61 Mio., im Mittel 45 Zeilen): liest **alle** Zeilen der Adresse samt Verlauf. Die Zeilenzahl je Adresse wuchs mit jeder Wiederholung nach dem Abhaken; das hört mit diesem Stand auf. Die Ersparnis ist nicht berechenbar (hängt an der Zahl der Dubletten, die schon dort liegen): bestehende bleiben, bis eine Bereinigung (eigener Auftrag, einmalig: ältere übernommene Zeilen mit gleichem Schlüssel und gleichem Hash löschen, die jüngste bleibt; kostet Schreibzeilen) sie entfernt.
- `SELECT plattform, url, staffel FROM pruefung WHERE uebernommen = 0` (damals in `pruefung-stand-briefkasten.ts`, heute `offeneZeilen` in `worker/src/titelzeile-lesen.ts:102` mit mehr Spalten und Filter; 435 × 3.920 = 1,71 Mio.): liest alle offenen Zeilen. Offen bleibt, was der Bau nicht zuordnet; daran ändert dieser Stand nichts (Wiederholungen mit gleichem Hash entstanden schon vorher nicht als zweite offene Zeile). Nicht Teil dieses Auftrags.
- `prime_folge` mit Unterabfrage `(SELECT p.titel FROM pruefung p WHERE p.url = f.url …)` (`pruefung-rohfolgen.ts`, 56 Aufrufe, 1,46 Mio.) und `SELECT COUNT(*) FROM prime_folge WHERE uebernommen = 0 …` (106 × 13.081 = 1,39 Mio.): Tabelle `prime_folge`, durch PR 957 (Rohfolgen) berührt, nicht durch diesen. Die Unterabfrage nimmt je Rohfolge die jüngste `pruefung`-Zeile über `pruefung_url_zeit` (eine Zeile), wächst nicht mit den Dubletten.
- `DELETE FROM pruefung WHERE url = ?1 AND uebernommen = 0 …` (7.657 Aufrufe, 0,29 Mio.): so nur noch der Rückfall `loescheOffeneNachAdresse` ohne vorgeladene Zeilen, den eine Meldung nicht erreicht; der Aufruf stammt aus der Zeit vor #845 (Löschen über die ID, 11.10. 21:55). Ob die 7.657 Aufrufe vor oder nach dem Deploy von #845 liegen, ist nicht geprüft (Deploys heute 08:46, 10:24, 11:53 UTC).

**Kosten (lokal, workerd/miniflare, `tools/worker-schreibzeilen-messen.ts`, `meta.rows_written` mit Indexen):** `INSERT INTO pruefung` = 5 Zeilen (Tabelle, `sqlite_sequence`, `idx_pruefung_offen`, `pruefung_url_zeit`, `pruefung_gemeldet`; `pruefung_such_url` ist teilweise und bleibt bei NULL leer) + Tageszähler = 6. `UPDATE … SET gemeldet_am` oder `gemeldet_am, uebernommen = 0` = 4 (Tabelle + drei Indexe, alle drei enthalten die Spalte) + Zähler = 5. `UPDATE … SET uebernommen = 1` = 2, `UPDATE … SET notiz` (keine Indexspalte) = 1. Ein UPDATE ist also nur 1 Zeile billiger als ein INSERT; der Gewinn kommt vom Auslassen.

| Meldung (Zeile schon übernommen, Netflix, eine Folge) | geschrieben vorher | nachher | gelesen vorher | nachher |
|---|---|---|---|---|
| gleich, selber Tag | 6 | 0 | 4 | 1 |
| gleich, Zeile von gestern | 6 | 5 | 4 | 3 |
| gleich, Zeile älter als Listenbau | 6 | 5 | 5 | 3 |
| andere Notiz | 6 | 6 | 6 | 4 |
| zurück zum alten Stand (A, B, A) | 6 | 6 | 7 | 5 |

(vorher = Stand `474043f75`; die Zeile „von gestern“ hat vorher denselben Pfad wie jede übernommene Zeile: INSERT.) Die Lesezeilen sinken, weil keine zweite offene Dublette mehr entsteht.

**Reihenfolge nach dem Merge:** keine Migration; nur Worker deployen (`cd worker && npx wrangler deploy --config wrangler.toml`). Nachmessen am Tag danach mit `node tools/d1-verbrauch.mjs --lokal --zeitraum 1d` bzw. `wrangler d1 insights` (Aufrufe von `INSERT INTO pruefung` und `UPDATE pruefung SET gemeldet_am`).

