## Eine Meldung liest nur ihre Folge: n² Lesezeilen bei Disney+ beseitigt (12.10.2026, Migration 053)

**Befund:** `ladeOffeneHashes` (`worker/src/pruefung-unveraendert.ts`) holte je Meldung alle Zeilen ihrer Adresse (`pruefung_url_zeit`). Gebraucht werden je Meldung nur die Zeilen derselben Folge (Adresse, Folge, Staffel, Seitenkennung): die offenen für „gleicher Hash?" und die Dubletten-IDs zum Löschen, die jüngste übernommene für das Überspringen nach dem Abhaken. Disney+ meldet eine Folge je Anfrage (kein Stapel), also las ein Durchgang über n Folgen rund n² Zeilen (Tabellenzeile + Indexzeile je Treffer).

**Weg (a) im Worker, gebaut:** Neuer Index `pruefung_folge (url, folge_nr, staffel, seiten_kennung)` (Migration 053); die Ladeabfrage sucht darin nur die gemeldeten Schlüssel. Die Schlüssel reisen als JSON in einem Parameter (`json_each`, `CROSS JOIN` legt die Reihenfolge fest, `IS` wegen NULL): eine Abfrage je Aufruf, auch für einen Stapel zu 10 — das Limit von 50 Abfragen je Aufruf bleibt unberührt. `folgeVon()` ist die eine Ableitung des Schlüssels für Laden, Vergleichen und Ersetzen.
**Weg (b) in der Erweiterung, verworfen:** offene Hashes je Durchgang holen und mitschicken braucht einen Erweiterungs-Release, einen neuen Lesepfad im Worker (die Hashes liefe über ein weiteres GET, das selbst Zeilen liest) und vertraut dem Client eine Entscheidung an, die der Worker selbst treffen kann. (a) beseitigt das n² allein und ohne Release.

**Gemessen** (lokal, workerd, `tools/worker-folge-lesen-messen.ts`, Bestand `pruefung` 17.800 Zeilen; `meta.rows_read` über alle Anweisungen einer Meldung, Summe je Durchgang einzeln gemeldeter Folgen):

| Durchgang | vorher | nachher |
|---|---|---|
| Wiederholung unverändert, 24 Folgen | 624 | 96 |
| Wiederholung unverändert, 100 Folgen | 10.200 | 400 |
| Wiederholung unverändert, 200 Folgen | 40.400 | 800 |
| Wiederholung mit geänderter Sprache, 200 Folgen | 42.000 | 2.400 |
| erster Durchgang, 200 Folgen | 21.099 | 1.200 |
| Netflix, Stapel zu 10, Wiederholung, 70 Folgen | 497 | 216 |

Eine unveränderte Disney+-Folge kostet jetzt 4 Lesezeilen, unabhängig von der Seitengröße (vorher 2n). Die Gegenprobe (dieselben 52 Anfragen gegen den alten und den neuen Stand: Einzel, Stapel, Dubletten, NULL-Schlüssel, Seitenkennungen, Abhaken, A-B-A, Altbestand ohne Hash) liefert gleiche Antworten und gleiche gespeicherte Zeilen. Der Test in `tools/worker-tagesdeckel.test.ts` prüft den Plan (`SEARCH p USING INDEX pruefung_folge (url=? AND folge_nr=? AND staffel=? AND seiten_kennung=?)`) und dass die Abfrage bei einer Seite mit 200 Folgen genau die Zeile der Folge liefert.

**Kosten:** ein weiterer Indexeintrag je eingefügter und je gelöschter `pruefung`-Zeile; unveränderte Meldungen schreiben weiter 0. Einmalig kostet das Anlegen rund 18.000 geschriebene Zeilen (Stand 12.10.2026). `pruefung_url_zeit` bleibt (Serientitel, Zähler, Löschen lesen darüber).

**Ohne Index-Hinweis (Entscheidung 12.10.2026):** Ein `INDEXED BY pruefung_folge` ließ jede Meldung mit 500 scheitern, solange die Migration fehlt; es steht nicht in der Abfrage. Der Planer wählt den Index von selbst (vier Gleichheiten, `CROSS JOIN` setzt `json_each` nach außen): `EXPLAIN QUERY PLAN` der vollen Abfrage lautet `SCAN k VIRTUAL TABLE INDEX 1 ; SEARCH p USING INDEX pruefung_folge (url=? AND folge_nr=? AND staffel=? AND seiten_kennung=?)`, mit 17.800 Zeilen (89 Adressen zu 200 Folgen) ohne und mit `ANALYZE`; abgesichert in `tools/worker-tagesdeckel.test.ts` (`check:worker`). Grenze: Das ist SQLite lokal; ob D1 mit seiner Statistik dasselbe wählt, zeigt `rows_read` nach dem Deploy.

**Reihenfolge nach dem Merge (ausgeführt am 13.10.2026, Abschnitt „D1-Umbau eingespielt“):** erst Migration 053 remote empfohlen (`cd worker && npx wrangler d1 execute anime-kalender --remote --file=migrations/053-pruefung-folge-index.sql`, nach 00:00 UTC bzw. wenn das Konto wieder frei ist), dann `npx wrangler deploy --config wrangler.toml`. Zwingend ist sie nicht: Der neue Worker vor der Migration läuft, liest aber über `pruefung_url_zeit` wieder alle Zeilen der Adresse (n² wie vorher), statt Meldungen zu verlieren. Der alte Worker läuft nach der Migration unverändert weiter. Keine Erweiterungsänderung.

**Offen (nicht Teil dieses Umbaus):** Der Rest (4 Lesezeilen je unveränderter, rund 12 je geänderter Folge) wurde nicht weiter zerlegt.
