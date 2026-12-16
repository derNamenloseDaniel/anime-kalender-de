# Worker-Cron-CPU p99 40–50 ms — Ursache und Vorschlag (05.12.2026)

Auftrag worker-cron-cpu-0512, Rolle Analyst. Nur gelesen und lokal gemessen; kein Deploy, kein D1, kein Cloudflare-Zugriff (im Container steht kein Cloudflare-Token). Folge: **je Trigger getrennte CPU-Zahlen liegen nicht vor**; wo das die Ursache offen lässt, steht es unten.

## Kurzfassung

1. **Keine Änderung ab 27./28.11. hat p99 angehoben.** p99 lag schon vorher bei 50–73 ms (25.11. 72,8; 26.11. 51,6; 27.11. 50,7; 28.11. 56,7) und danach bei 34–51. Der Fix #5125 hat den **Median** gesenkt (13,6 ms am 28.11. → 6,0 ms am 29.11.), den Schwanz nur etwas. Die Annahme „Spitzen ab 28.11.“ stimmt nicht: Die Spitzen waren da, nur ohne Messwert (Cron-Datensatz bis 24.11. leer).
2. **Plausibelste Ursache des Schwanzes:** der Digest-Lauf (eigener Trigger `0 5,6 * * *`) lädt und parst fünf große Dateien; lokal 9,3 ms (Median, Node), mit dem im Repo gemessenen Betriebsfaktor 4–5 sind das **37–47 ms** — genau das beobachtete p99. Belegt ist das nur als Rechnung, nicht als Messung am Trigger (siehe „Offen“).
3. **Die Schwelle 8 ms für p99 ist die falsche Größe.** Bei 0 `exceededCpu` und 0 Fehlern an allen gemessenen Tagen, obwohl p99 dauernd über 10 ms liegt, wird nichts abgebrochen. Sinnvoll ist: Median je Trigger unter dem Limit und `exceededCpu = 0` rot.
4. **Empfehlung:** (b) zuerst: Wache misst und meldet je Trigger (Daten sind im Abruf schon da), Warnschwelle weg vom p99 aller Trigger. (a) Digest-Lauf nur auf Wunsch schlank machen, erwartet p99 ≈ 25 ms, nicht unter 8 ms.

## 1. Was läuft je Takt

Trigger: `worker/wrangler.toml:12` `crons = ["0 * * * *", "0 5,6 * * *", "*/5 * * * *"]`; Verteilung in `worker/src/index.ts:708-743`. Je UTC-Tag 288 + 24 + 2 = **314 Aufrufe** (zur vollen Stunde laufen `0 * * * *` und `*/5` gleichzeitig).

| Trigger | Aufrufe/Tag | Arbeit | Große Schritte |
|---|---|---|---|
| `*/5` (`index.ts:716`) | 288 | `starteSchnelleLaeufe`, `pushSchnellMitLog`, `ausbleibenMitLog` | `worker-termine.json` 41 KB parsen (lokal 0,1 ms) — der **Normalfall, p50 ≈ 7 ms** (Doku: 1,5 ms lokal ×4,5). Selten: `pushVersand` (D1), `ausbleibenMessen` nur wenn R2-Schalter `ausbleiben/schalter`=`an` **und** ein Crunchyroll-Termin fällig ist: 2–3 fremde `fetch` + `r.json()` der Folgenliste + `JSON.stringify` + R2-Schreiben (`ausbleiben-messer.ts:96-161`) |
| `0 * * * *` (`index.ts:719-743`) | 24 | Schnellmesser, `loescheAbgelaufenes` (3 D1-Schreibzugriffe), `frischeWache` (+1 fetch, seit #5653), `starteFaelligeLaeufe` (GitHub-REST, nur wenn fällig), `crunchyrollLand` + D1-Insert, `pushStuendlich`, `runMonitor` (20 Seiten, je 64 KB) | `worker-termine.json` + 20 Monitor-Abrufe; Doku 26.11.: Stundenlauf 5,6 ms lokal → ≈ 25 ms im Betrieb |
| `0 5,6 * * *` (`index.ts:710`) | 2 (nur 1 arbeitet) | `runDigest` (`index.ts:158`): läuft nur, wenn Berliner Stunde = 7, sonst sofort „nichts zu tun“ | `loadEvents` 1.314 KB, `loadReleaseLinks` 942 KB, `loadNeuMitSynchro` 23 KB, `loadNews` 324 KB, `loadReihen` 82 KB = 2,7 MB `JSON.parse` (`index.ts:174-179`), dazu Filter, Mails, D1 |

Lokale Messung (Node, `process.cpuUsage`, 15 Läufe, nur `JSON.parse` der Dateien aus `public/data/`, Skript im Scratchpad):
- Digest-Dateien (events, releases, neu-mit-synchro, news, reihen): Median **9,3 ms**, Maximum 14,6 ms.
- `worker-termine.json` (5-Minuten-Normalfall): Median 0,1 ms.

Betriebsfaktor: `docs/wissen/betrieb/eine-meldung-liest-nur-ihre-folge-n2-lesezeilen-bei-disney.md:3` — 72,8 ms im Betrieb gegen 14–18 ms lokal am 25.11. (≈ 4–5×). Nur eine Beobachtung, kein Gesetz.

## 2. Verlauf p50/p99 des Cron (Lauf 46043605935, 46284511379, 47543062387)

| Tag | Cron p50/p99 ms | Bemerkung |
|---|---|---|
| 21.–24.11. | n/a | Cron-Datensatz leer; Gesamt-p99 (alle Aufrufe) 31–41 |
| 25.11. | 14,1 / 72,8 | |
| 26.11. | 16,1 / 51,6 | |
| 27.11. | 16,4 / 50,7 | #5125 gemergt 18:59 MEZ, noch nicht ausgeliefert |
| 28.11. | 13,6 / 56,7 | |
| 29.11. | 6,2 / 49,5 | erster Tag mit Fix: p50 halbiert |
| 30.11.–05.12. | 6,4–7,5 / 39–51,3 | |

Befunde:
- Der Sprung beim Median fällt auf den 28./29.11. (Auslieferung von #5125), der beim p99 gibt es nicht: 56,7 → 49,5 → 39–51.
- Gesamt-p99 (alle Aufrufe, auch `fetch`) liegt seit 21.11. bei 31–52 ms, **vor** allen genannten Commits. Der Schwanz ist also nicht neu.
- Commits mit Wirkung auf Cron-Pfade seit 27.11.: `1aa39e22e` (#5125, Median ↓), `abfdfcc84` (#5653, Frischewache: +1 fetch + `JSON.parse` von `meta.json`, klein), `0afd35447` (#5720 News), `74b4a618e` (#5383 freenet im Wecker). `d6cc4a848` (#5319) und `ff19f8564` (#5363) berühren `worker/src/` nur über Routen (`/stand`, Aufträge), nicht über `scheduled`. Keiner davon erklärt einen Anstieg; die Tageswerte nach dem 29.11. schwanken ohne Trend (43,6 / 47,2 / 51,3 / 39 / 42,9).

## 3. Ist 8 ms für p99 die richtige Größe?

- Belegt im Repo: `tools/kapazitaet-bewertung.mjs:71` „Cloudflare bricht erst bei dauerhaftem Überschreiten ab: Cron p99 50–73 ms bei 0 exceededCpu“; Warnung zählt nur `exceededCpu` (`:82`, `:85`).
- Gemessen: an allen 15 Tagen 0 `exceededCpu`, 0 Fehler (Logs der drei Läufe), obwohl p99 des Cron ab 25.11. täglich 5× über dem Free-Limit von 10 ms liegt. Also: **ja, `exceededCpu = 0` heißt, dass nichts wegen CPU abgebrochen wurde** (Einschränkung: gezählt wird nur dieser Status, `exceededResources` nicht — im Repo steht das selbst so, `kapazitaet-bewertung.mjs:82`).
- Folge: p99 ≤ 8 ms zu fordern verlangt, dass auch der Digest-Lauf (2,7 MB parsen) unter 8 ms bleibt; das ist mit dem heutigen Aufbau ausgeschlossen und bringt keinen Nutzen, solange nichts abgebrochen wird. Als täglich wiederkehrende Warnung verbraucht sie nur Aufmerksamkeit.
- Nicht aus dem Repo belegt: wie Cloudflare das Free-Limit im Einzelnen durchsetzt (Dauer, Toleranz). Das wäre eine Aussage aus Cloudflares Doku, die ich hier nicht abgerufen habe.

## 4. Empfehlung

**(b) Wache ändern — klein, ohne Risiko für den Betrieb:**
1. `tools/kapazitaet-messen.mjs`: Die Abfrage liefert `cron` je Einzelereignis schon (`:31`). Zusätzlich je Trigger p50, p99, Maximum und Zahl der Aufrufe ausgeben (`*/5`, `0 * * * *`, `0 5,6 * * *`). Das ist die fehlende Messung, die die Ursache belegt oder widerlegt.
2. `tools/kapazitaet-bewertung.mjs`: Warnung nicht mehr auf p99 aller Trigger, sondern (i) Median des `*/5`-Triggers über 5 ms (Free-Limit 10 ms; Regel wie `ausbleiben-cpu-messen`) und (ii) `exceededCpu > 0` rot (gilt schon). Der Schwanz bleibt im Protokoll als Zahl, ohne Warnung.
3. Tests: `tools/kapazitaet.test.mjs` um die Trigger-Aufteilung ergänzen; Abnahme: nächster Lauf von `d1-verbrauch.yml` zeigt drei Zeilen je Trigger.
4. **Nicht** unter „erklärt“ (`tools/erklaerte-spitzen.json`) eintragen: Die Ursache ist noch Rechnung, nicht Messung.

**(a) Code-Fix, erst nach 1. und nur wenn Daniel den Schwanz tiefer haben will:**
- Digest nimmt statt 2,7 MB Dateien einen Bau-Ausschnitt (Termine von heute bis +7 Tage, Links nur dieser Termine, `news` nur die Kurzzeilen), analog `worker-termine.json` (`pipeline/bau/13-9-worker-termine.ts`, `shared/worker-termine.ts`, Lesen in `worker/src/index.ts:174-179`). Erwartung: Digest 37–47 → grob 10–15 ms im Betrieb (Schätzung, Faktor 4,5 unsicher).
- Dann bestimmt der Stundenlauf (≈ 25 ms) den p99. Unter 10 ms käme er nur mit Monitor auf eigenem Trigger `30 * * * *` (Doku 26.11.: Stundenlauf ohne Monitor ≈ 3 ms lokal) und weiteren Teilungen; die Trigger-Grenze (fünf je Worker, vier belegt) setzt das enge Grenzen.
- Tests/Abnahme: `tools/worker-termine.test.ts`-Muster (Ausschnitt gleich Volldatei), `tools/worker-digest-versand.test.ts`, Messung wie in betrieb.md 26.11.; Abnahme am Betrieb erst durch die neue Trigger-Zeile aus (b).
- Umbau und Verhaltensänderung nicht im selben Commit.

## Offen / Grenzen der Aussagen

- **Welche vier Aufrufe am Tag die p99 bestimmen, ist nicht gemessen.** p99 ist bei 314 Aufrufen der vierte Wert von oben (`rang`, `kapazitaet-messen.mjs:50-53`); ein einzelner Digest-Lauf genügt dafür nicht. Weitere Kandidaten: Stunden-Aufrufe mit fälligem Wecker-Lauf oder Push-Versand, und der Ausbleiben-Messer im 5-Minuten-Takt (Zustand des R2-Schalters nicht geprüft). Die Trigger-Zeilen aus (b) entscheiden das binnen eines Tages.
- Der Betriebsfaktor 4–5 stammt aus einem einzigen Vergleich (25.11.).
- 05.12. ist ein Teiltag (Lauf 16:37 UTC).
- GitHub-REST-Abrufe in diesem Auftrag: 7 für Recherche (Lauf-Liste 1, Jobs und Logs dreier Läufe 6) plus die des PR-Skripts (nicht gezählt, geschätzt unter 10); Budget 30 eingehalten.
