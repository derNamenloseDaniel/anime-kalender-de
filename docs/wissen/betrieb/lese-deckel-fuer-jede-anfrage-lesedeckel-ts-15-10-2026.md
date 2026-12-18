## Lese-Deckel für jede Anfrage (`lesedeckel.ts`, 15.10.2026)

**Anlass:** Am 15.10.2026 um 12:48 MESZ waren 6,72 Mio. Zeilen gelesen (Kontingent 5 Mio.), D1 stand bis 02:00 MESZ. Der Tagesdeckel zählte nur Meldungen; `GET /pruefung?token=` (`offenePruefungen`, rund 36.000 Zeilen je Aufruf laut Insights) lief bei jedem Prime-Seitenaufruf der Erweiterung am Zähler vorbei.

**Würde der Riegel je Anfrage (5.000) den Bau sperren?** Auf `main` vor diesem Stand nein: Er sitzt nur in `mitTagesdeckel`, und das umschließt nur Meldungen (`istMeldung`); der Bau-Abruf und die Aufträge laufen daneben. Ein auf alle Routen ausgeweiteter Riegel hätte es getan (36.000 > 5.000, Buchung von `DECKEL_LESEN`). Deshalb bleibt der Riegel bei den Meldungen.

**Inventur (lokal, workerd, `meta.rows_read`, Bestand wie am 12.10.: `pruefung` 17.800, `prime_folge` 55.000; `titel_zeile` und `pruefung_titel` leer, darum liegt `?token=` lokal weit unter dem Produktionswert):**

| Route (Datei:Zeile) | Cache | gelesen lokal |
|---|---|---|
| `?token=` offene, alle (`pruefung-lesen.ts:149`) | neu R2, 5 min nach Marke | 1.002 (Produktion ~36.000) |
| `?token=&plattform=primevideo` | neu R2 | 4.269 |
| `?zaehlen=1` (`pruefung-lesen.ts:49`, `pruefung-zaehlen.ts`) | Edge 2 h je Rechenzentrum | 61.315 |
| `?stand=1` (`pruefung-lesen.ts:45`) | Edge 5 min | 43.513 |
| `?rohfolgen=1&namen=1` (`pruefung-lesen.ts:47`) | Edge | 35.601 |
| `?rohfolgen=1` Seite 1 | Edge | 11.101 |
| `?alle=1` Seite 1 (`pruefung-lesen.ts:135`) | R2 | 10.000 |
| `?gemeldet=<url>` (`pruefung-lesen.ts:26`) | Edge 30 min | 2 |
| `/verlauf` (`verlauf.ts:9`), `/lauf` (`lauf.ts:42`, `:164`) | – | 1–4 |
| `/status` (`worker/src/index.ts:569`, `site_status`), `/health` (`subscribers` in `worker/src/index.ts:590`) | – | Tabellengröße (Dutzende) bzw. aktive Abonnenten |

**Was jetzt gilt:** Jede Anfrage läuft über `mitEingang` (`auffangnetz.ts`) → `mitLesedeckel`: zählende Datenbank (auch `first()`), gelesene Zeilen je Isolate gesammelt und ab 1.000 in `schreib_tag.gelesen` gebucht (höchstens 5.000 Buchungen am Tag statt einer je Anfrage). Ab `DECKEL_LESEN` (jetzt 3,0 Mio.: Die Grundlast steckt im Zähler, aber nach dem Deckel lesen Cron, Schnellmesser-DO, D1-API-Werkzeuge und freie Bau-Abrufe ungezählt weiter, zusammen höchstens ~1,8 Mio.; bei 3,5 Mio. wären es im schlimmsten Fall 5,3 Mio.) bekommen `/pruefung`, `/netzfund`, `/vorfall` ohne gültiges Token beim ersten D1-Zugriff 429; Cache-Treffer laufen weiter. `/lauf`, `/verlauf`, `/status` (zusammen unter 30.000 Zeilen am Tag) werden gezählt, aber nie gesperrt (15.10.2026), damit die Statusanzeige am Deckel nicht blind ist. Frei: Token-Anfragen (Bau, Läufe, Meldungen unter ihrem eigenen Deckel) und Besucher-Wege. Nicht gezählt: Cron (`scheduled`), Newsletter-Worker, Board, Sammelstände verlorener Isolates (< 1.000 je Isolate), Hintergrundaufgaben nach der Antwort.

**Nachprüfen:** nach einem Tag `wrangler d1 insights` gegen `schreib_tag.gelesen` (an der Meldungskopie) halten; liegt der Zähler weit unter den Insights, ist der ungezählte Rest größer als die Reserve (seit 15.10.2026 2,0 Mio. bis zum Kontingent).
