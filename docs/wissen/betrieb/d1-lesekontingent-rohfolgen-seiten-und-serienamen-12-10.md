## D1-Lesekontingent: Rohfolgen-Seiten und Serienamen (12.10.2026, Abend)

**Anlass:** Das Leselimit (5 Mio. Zeilen je UTC-Tag) riss am 12.10.2026 erneut. `wrangler d1 insights DB --config wrangler.toml --time-period 1d --sort-type sum --sort-by reads` (12.10., 12:20 UTC, kostet kein Kontingent) nannte fünf Posten. `?gemeldet=` behandelt ein anderer PR.

| Posten (Aufrufe × Zeilen = Tag) | Aufrufer, Takt | Hebel | Erwartung je Tag |
|---|---|---|---|
| `SELECT plattform, url, staffel FROM pruefung WHERE uebernommen = 0`, 435 × 3.920 = 1,71 Mio. | `holeWartende` in `?stand=1`; zwei offene Tabs der Erweiterung × alle 5 min | **schon behoben** durch #912 (30 min Edge-Cache, Worker-Deploy 08:46 UTC); das 24-h-Fenster enthält noch 20 h davor (543 Aufrufe/Tag vorher = 22,6/h, davor-Anteil ≈ 461) | ≤ 48 × 3.920 = 0,19 Mio. je Rechenzentrum, −1,5 Mio. |
| `prime_folge`-Seite mit korrelierter Unterabfrage, 56 × 26.101 = 1,46 Mio. | `fetch-rohfolgen.ts` im Bestandsbau (`?rohfolgen=1&nach=`), ~19 Läufe × 3 Seiten | Serienname einmal je Adresse (`pruefung-serientitel.ts`, `json_each`) **und** Migration 051 (Teilindex `prime_folge_offen (id) WHERE uebernommen = 0`) | 0,29 Mio., **−1,17 Mio.** |
| `SELECT COUNT(*) FROM prime_folge WHERE uebernommen = 0 …`, 106 × 13.081 = 1,39 Mio. | dieselben Seiten (jede volle oder Folgeseite zählte neu) | `gesamt` und `COUNT(*)` entfallen; der Bau setzt über `weiter` fort (`fetch-rohfolgen.ts` las `gesamt` nur für Log und Seitengrenze) | 0, **−1,39 Mio.** |
| `SELECT url, MAX(titel) … GROUP BY url`, 22 × 17.533 = 0,39 Mio. | `fetch-folgen-zuordnung.ts` (`namen=1`), ein Abruf je Bestandsbau; jede Meldung verwarf den Auszug | R2-Frist für `namen` 6 h statt 10 min (`FRIST_NAMEN_MS`) | ≤ 4 × 17.533 = 0,07 Mio., **−0,32 Mio.** |
| `SELECT plattform, url, folge_nr, staffel FROM pruefung WHERE uebernommen = 0`, 17 × 3.451 = 0,06 Mio. | `?zaehlen=1&nummern=1` (`disney.js`), schon 30 min im Edge-Cache | **nichts gebaut**: eine Zusammenlegung mit den wartenden Meldungen spart höchstens 0,06 Mio. und fasst `pruefung-zaehlen.ts` an | 0,06 Mio. bleibt |

**Summe dieses PR: rund −2,9 Mio. gelesene Zeilen am Tag** (4,87 Mio. am 12.10.), dazu −1,5 Mio. aus dem schon deployten #912.

**Warum die Seite so viel las (EXPLAIN QUERY PLAN):** Mit `prime_folge_offen (uebernommen, gemeldet_am)` lautete der Plan `SEARCH f USING INDEX prime_folge_offen (uebernommen=?)` plus `USE TEMP B-TREE FOR ORDER BY`: SQLite holte bei **jeder** Seite alle ~13.000 offenen Zeilen und sortierte sie nach `id`. Der Teilindex auf `id` liefert die offenen Zeilen schon geordnet (`SEARCH f USING INDEX prime_folge_offen (id>?)`), die Seite liest nur ihre 5.000. Die Unterabfrage je Rohfolge (`pruefung_url_zeit`, bis zu 5.000 Nachschläge je Seite) wird zu einer Abfrage über die Adressen der Seite (`WITH u(url) AS (SELECT value FROM json_each(?1))`, eine Prime-Seite trägt ~90 Folgen unter einer Adresse). Das Ergebnis ist Zeile für Zeile gleich (Vergleich lokal: alle 13.750 Folgen samt `serientitel` deckungsgleich, nur `gesamt` fehlt).

**Gemessen (lokal, workerd/miniflare, `tools/worker-lesezeilen-messen.ts`, `meta.rows_read`; Bestand wie am 12.10.: `pruefung` 17.800 Zeilen, `prime_folge` 55.000 mit 13.750 offenen auf 700 Adressen; ein Bau-Durchgang = 3 Seiten):**

| Stand | Seite 1 | Seite 2 | Seite 3 | Durchgang |
|---|---|---|---|---|
| vorher (`origin/main` `8c1112ddc`) | 47.915 | 42.927 | 36.246 | 127.088 |
| ohne COUNT und Unterabfrage | 28.094 | 23.094 | 17.946 | 69.134 |
| mit Teilindex (Migration 051) | 5.593 | 5.593 | 4.195 | **15.381** |

`namen=1` liest unverändert 17.800 je Rechnung; gespart wird die Häufigkeit. Produktiv liegt die Seitenabfrage im Mittel bei 26.101 je Aufruf (die lokale Rechnung zählt den `COUNT(*)` je Seite mit und kommt auf 42.000); die Ersparnis oben rechnet deshalb mit dem lokalen Endwert je Seite (≈ 5.100 im Mittel, 15.381 je Durchgang), nicht mit den lokalen Absolutwerten vorher. Das Verhältnis ist eine Schätzung, belegt erst das Nachmessen unten.

**Schreibzeilen (lokal, `meta.rows_written`, 100 Rohfolgen):** Einfügen 401 vorher wie nachher; Abhaken (`UPDATE … SET uebernommen = 1`) 200 → 100, weil ein Teilindex den Eintrag beim Abhaken nur noch entfernt, statt `(uebernommen, gemeldet_am)` neu zu schreiben: bei 62 Abhak-Aufrufen × 100 Ids am Tag rund −6.200 Zeilen. Einmalig kostet das Ersetzen des Index bis zu ~2 × 13.000 Zeilen (Löschen + Anlegen), also nach 00:00 UTC ausführen, wenn der Tagesdeckel (50.000) frisch ist. Kein zweiter Index: der alte `prime_folge_offen` hatte keinen anderen Leser (`COUNT(*)` entfällt, alle übrigen Abfragen laufen über Primärschlüssel, `prime_folge_seite`, `prime_folge_gti`).
