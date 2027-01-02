## Zeitprobe: was allein durch Zeitablauf rot wird (25.12.2026, N53)

Anlass: Am 25.12. standen zwei Bauabbrüche fest (01.01. und 01.02.2027, [vertont vor dem Start](../datensatz/vertont-vor-dem-start-25-12-2026.md)), die ohne neue Daten kamen. `node tools/zeitprobe.mjs` sucht solche Tage selbst.

**So läuft sie:** eigener Klon, Bau, Arbeitslisten, `data:validate`, `check:bestand` und die übrigen Prüfungen des Bestandsbaus, je Zeitpunkt von vorn. Zeitpunkte (`tools/zeitprobe-punkte.mjs`): morgen, morgen 22:30 und 23:30 UTC (Berliner Tageswechsel), in einer Woche, Silvester 23:30 und Neujahr 00:30 Berlin, Neujahr, erster Montag, vier Monatsanfänge, Zeitumstellung. Zuerst läuft alles mit der Uhr von heute; gemeldet wird nur, was dort fehlt. Neu Rotes läuft ein zweites Mal allein, sonst zählte jede unter Last gerissene Frist.

- Die Uhr stellt `tools/uhr-versatz.cjs` über `NODE_OPTIONS` in jedem Kindprozess. Sie läuft weiter; `tools/feste-uhr.ts` steht und gilt nur im eigenen Prozess. Nicht gestellt: Dateizeiten, `git`, eigene `vm`-Kontexte. Darum fehlt `check:extension`: Test und Skript sähen dort verschiedene Tage.
- `tools/netz-aus.cjs` sperrt `fetch` nach außen, sonst fragte jede Runde dieselben Server.
- Ohne echten `data/cache` entsteht ein Ersatz aus dem ausgelieferten Bestand (`tools/zeitprobe-kulisse.mjs`): Titel wie bei `bau-vergleich`, dazu der Katalog aus `ohne-synchro.json` und die geplanten Titel hinter dem Toggle.
- `tools/zeitprobe-gewollt.json` nennt Grenzen, die ein Sammler sonst laufend erneuert, je mit `abTagen`: Nächste Woche fällig ist die Grenze ein Fehler, in drei Monaten nicht.
- `--mit-logik` nimmt `check:logic` dazu (nur in CI), `--tage 8` begrenzt auf die nächsten Tage, `--ablage <ordner>` behält die vollen Ausgaben.

**Laufzeit:** rund 7 min je Zeitpunkt auf 4 Kernen (Bau 70 bis 110 s, Listen 50 bis 65 s, `check:bestand-liste` 230 bis 280 s), bei Überlast bis 15 min; in CI noch nicht gemessen. `--tage 8` sind fünf Läufe samt dem von heute, um Neujahr sieben; alle Zeitpunkte bis April dreizehn.

**Vorschlag für den täglichen Lauf:** ein Job in `nacht-pruefung.yml` mit wiederhergestelltem `anilist-cache` und `node tools/zeitprobe.mjs --tage 8`, `timeout-minutes: 90`; sonntags ohne `--tage` und mit `--mit-logik`. Rot läuft dort schon in den Alarm. So steht jeder Tageswechsel eine Woche vorher siebenmal auf dem Prüfstand.

### Was die erste Probe fand

| bricht ab | was | Stand |
|---|---|---|
| 28.12.2026 | Crunchyroll-Wochenprogramm „28. Dezember bis 3. Januar“ hieß 2025, alle deutschen Folgen der Woche verworfen | behoben (`wocheAus`) |
| 31.12.2026 | DD-20: Quelle über 90 Tage alt; erst drei Titel in Quarantäne, ab 01.01. fünf und damit jeder Bestandsbau rot | behoben (`trenneGealtert`) |
| 01.01.2027 | Artikel ohne Jahr: „Start: 28. Dezember“ wurde ein Termin im Dezember 2027 | behoben (`jahrOhneAngabe`) |
| 04.01.2027 | Wochenlauf hakt den AniList-Jahrgang 2026 für immer ab | behoben: das Vorjahr bleibt bis Ende Februar offen (`fertigBis`) |
| 05.01.2027 | DD-24: angekündigte Synchro ohne Tag war kein Beleg, Bau rot am Tag des japanischen Starts (213752) | behoben |
| 19.01.2027 | `check:logic` in jedem PR rot: zwei Blöcke mit `baueNews` lasen die echte Uhr bei festen Herbsttagen | behoben (`festeUhr`) |
| 01.01.2027 | Saisonseite fällt mit dem ersten Bau von 63 auf 2 Serien | offen, Entscheidung |
| 01.02.2027 | DD-24: Sekiro: No Defeat (10021997) ist nur „geplant“; steht es dann noch so, hält es den Bau an | offen |

**Lehre:** Eine Bestandsprüfung darf nicht rot werden, weil ein Tag vergeht. Sie vergleicht mit dem ausgelieferten Stand (`pipeline/lib/ausgelieferter-stand.ts`: `HEAD`, im PR dessen Basis): Rot ist, was der Lauf verschlechtert; was nur altert, meldet die Wochenwache. Wochenprogramm, Artikeljahr und AniList-Jahrgang fand kein Bau, sondern das Lesen der Stellen, die ein Jahr ergänzen (`getFullYear`, `slice(0, 4)`, `jahr + 1`): Sammler laufen in der Probe nicht mit.

Prüfungen: `pipeline/check-katalog-jahrgang.ts`, `tools/zeitprobe-teile.test.mjs`, `tools/zeitprobe.test.mjs`, `pipeline/check-woche-jahreswechsel.ts`, `pipeline/check-jahr-ohne-angabe.ts`, `pipeline/check-ankuendigung-frische-regel.ts`, `pipeline/check-ohne-jeden-beleg-regel.ts`.

**Uhrzeit statt Datum (02.01.2027):** Die Zeitprobe läuft nirgends von selbst und fährt Tests nur mit `--mit-logik`. Werkzeugtests mit Uhr-Vorgabe fährt darum `tools/nachtprobe.test.mjs` in jeder Kette um 00:05 Berlin (PR 8831 war der Anlass). Ein Test, der dort nur an `git`-Stempeln oder Dateialtern hängt, setzt `GIT_COMMITTER_DATE` und gibt `jetzt` fest.
