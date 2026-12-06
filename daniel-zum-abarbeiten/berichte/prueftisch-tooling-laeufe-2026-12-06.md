# Prüftisch Tooling & Läufe — 29.11.–05.12.2026

Analyst, Messung am 06.12.2026. **Stichprobe, nicht Vollerhebung** (siehe „Messgrenzen“). Keine Code-Änderung.

## Messgrenzen (zuerst lesen)

- Die Läufe-Suche (`GET /actions/runs?created=…`) liefert höchstens 1000 Treffer je Fenster, neueste zuerst. Die Berliner Tagesfenster 29.11. (1586), 30.11. (2109), 01.12. (1126) und 04.12. (1454) sind gekappt; 02.12. (929) und 03.12. (900) sind vollständig; **05.12. fehlt ganz**. Geholt: **5129 eindeutige Läufe** (je UTC-Tag 29.11. 1000, 30.11. 1000, 01.12. 1086, 02.12. 869, 03.12. 874, 04.12. 300). Gekappte Tage sind auf die späte Tageshälfte verzerrt.
- **Anfragebudget überschritten (mein Fehler):** vorher `used` 644, nachher 858, also etwa 214 Abrufe statt höchstens 150. Ursache: Die Seitenschleife lief über das 1000er-Limit hinaus weiter und holte leere Seiten. Danach 0 weitere Abrufe. `rate_limit` vorher: remaining 14356 von 15000; nachher: 14142 (die PR-Einreichung kommt dazu).
- **Nicht gemessen** (Budget): Jobs/Schritte der roten Läufe (Auftrag 2: Fehlschritte), Job-Logs (Aufträge 3 und 4: erste Fehlerzeile, Rate-Limit, D1, Zeitgrenzen). Die Spalten `timed_out` zeigen nur das Lauf-Ergebnis, nicht Log-Hinweise.
- **Vorbericht fehlt im Checkout:** `berichte/` ist ignoriert, `prueftisch-tooling-laeufe-2026-10-19.md` liegt weder auf `zug` noch auf `main`. Verglichen wird mit der Protokollzeile vom 19.10.2026 (Bestandsbau 26 % der Woche rot, 13 h ohne Deploy, 0 Flakes). Andere Messgröße (Zeitanteil, nicht Laufanteil): kein Zahlenvergleich.

## Kennzahlen

Rohquelle und Befehl: `gh api -X GET repos/dernamenlosedaniel/anime-kalender-de/actions/runs -f created="<von>..<bis>" -f per_page=100 -f page=<n>` je Berliner Tag (UTC-Fenster 23:00–22:59), Felder `id,name,path,event,head_sha,run_attempt,status,conclusion,created_at,run_started_at,updated_at`; Auswertung `node auswerten.mjs runs.jsonl` (Dauer = `updated_at − run_started_at`, ohne abgebrochene und übersprungene Läufe).

Gesamt (5129 Läufe): success 3467, **failure 168**, **cancelled 188**, **timed_out 0**, skipped 1291. Ohne Übersprungene (3838): 4,4 % rot, 4,9 % abgebrochen.

| Workflow | Läufe | rot | abgebr. | timed_out | übersprungen | Median min | p90 min |
|---|---|---|---|---|---|---|---|
| pr-pruefer-nachtrag | 1263 | 0 | 1 | 0 | 115 | 0,4 | 1,7 |
| pr-pruefung (Prüfkette) | 603 | 35 | 71 | 0 | 179 | 7,2 | 23,7 |
| deploy | 599 | 3 | 6 | 0 | 372 | 12,9 | 18,3 |
| bestand-bauen | 459 | 8 | 15 | 0 | 278 | 14,8 | 27,5 |
| nachlauf | 397 | 7 | 45 | 0 | 0 | 5,3 | 11,8 |
| pr-pruefer | 318 | 1 | 10 | 0 | 0 | 3,6 | 10,0 |
| mutationsprobe | 250 | **95** | 6 | 0 | 0 | 2,7 | 9,1 |
| claude-daten-merge | 218 | 1 | 0 | 0 | 0 | 0,2 | 1,1 |
| nacht-merger | 156 | 0 | 0 | 0 | 0 | 0,7 | 2,1 |
| aussehen-pruefen | 47 | 0 | **32** | 0 | 0 | 19,4 | 22,4 |
| cloud-abgabe | 18 | 6 | 0 | 0 | 0 | 0,5 | 1,2 |
| delta-wache | 5 | 4 | 0 | 0 | 0 | 1,6 | 1,9 |
| zug-fahrt | 42 | 2 | 0 | 0 | 0 | 2,2 | 2,8 |
| extension-version | 30 | 3 | 0 | 0 | 0 | 0,5 | 2,1 |

(Übrige Workflows je ≤ 1 rot; volle Liste in der Auswertung.) Rote Läufe je Ereignis: workflow_dispatch 103, pull_request 35, push 18, workflow_run 7, schedule 5. Rot je UTC-Tag: 29.11. 32, 30.11. 17, 01.12. 31, 02.12. 46, 03.12. 30, 04.12. 12 (Teiltage, nicht vergleichbar).

**Flakes** (rot, später grün bei gleichem Workflow-Namen und gleichem `head_sha`, ohne Codeänderung): **14 von 168 roten Läufen** (Vorbericht: 0). Mutationsprobe 13, Cloud-Abgabe 1. Gruppierung nach Namen, weil der Name bei der Mutationsprobe den Fall trägt; Gruppierung nur nach Datei ergäbe 46 und verwechselt verschiedene Fälle. `run_attempt > 1`: 6 Läufe. Nur die Mutationsprobe hat mehr als einen Flake; **Fehlschritte (Job, Schritt) nicht gemessen** (Budget).

## Funde

1. **Mutationsprobe ist der größte Rot-Erzeuger:** 95 von 168 roten Läufen (57 %); 95 von 250 Läufen rot (38 %), verteilt auf 41 Fälle, häufigste `wissensbaum-erhalt` 12, `synchro-ohne-tag-diff-a/-b` je 7, `freenet-sprache` 6, `watch-blaetter` 6. 13 davon wurden bei gleichem Stand später grün (Flake). Ob Rot hier „Mutant überlebt“ (gewollter Befund) oder Infrastruktur heißt, ist aus Metadaten nicht lesbar; Logs nicht gelesen.
2. **Abbrüche bündeln sich in der PR-Kette:** 188 abgebrochen, davon pr-pruefung 71 (16,7 % der 424 nicht übersprungenen), nachlauf 45 (11,3 %), aussehen-pruefen 32 von 47 (68 %), bestand-bauen 15, pr-pruefer 10. Das ist die Parallelitätssteuerung (neuer Push ersetzt den alten); 24.11. waren es 230 von 1248 (18 %), jetzt 188 von 5129 (3,7 %, aber andere Grundgesamtheit, siehe „Gegen den Vorbericht“). `aussehen-pruefen` läuft 19,4 min Median und wird zu zwei Dritteln abgebrochen: Arbeit, die niemand abliest.
3. **Prüfkette rot 35 von 424 (8,3 %)**; Bestandsbau rot 8 von 181 (4,4 %), nachlauf 7 rot. Kein `timed_out`. Deploy rot 3 von 227 echten Läufen (1,3 %).
4. **`workflow_dispatch` ist die größte rote Quelle (103 von 168 = 61 %)**; fast ausschließlich Mutationsprobe, die per Dispatch gestartet wird. Die Zahl hängt an der Mutationsprobe, nicht an manuellen Läufen.
5. **Kleine, schnelle Rote:** `delta-wache` 4 von 5, `cloud-abgabe` 6 von 18 (1 Flake), `extension-version` 3 von 30. Ursache nicht gelesen.

## Gegen den Vorbericht (19.10.2026)

- **Flakes 0 → 14 (nur Mutationsprobe/Cloud-Abgabe):** schlechter, aber die Mutationsprobe-Fälle gab es im Oktober so noch nicht in dieser Menge; Vergleich eingeschränkt.
- **Bestandsbau rot:** 26 % der Woche (Zeit) → 4,4 % der Läufe (Anteil): nicht vergleichbar. Der Vorbericht-Maßnahme „Wächter in `wecker-wache.yml`“ fehlt in dieser Messung eine Zeitreihe; **ob sie gewirkt hat, ist aus dieser Stichprobe nicht belegbar.** Immerhin: nur 1 `wecker-wache`-Lauf rot von 6, keine Verklemmung sichtbar (deploy 3 rot von 227).
- **Abbruchquote:** 24.11. (Durchlaufzeit-Bericht) 230/1248 = 18 %, jetzt 188/5129 = 3,7 %. Anderer Zähler (dort nur Prüfkette), für pr-pruefung allein 71/603 = 11,8 % beziehungsweise 16,7 % der nicht übersprungenen: **besser als 18 %, aber nur ungefähr**.
- **Kontingente:** nicht messbar (Logs fehlen); `d1-verbrauch.yml` 5 Läufe, 0 rot; kein einziger Lauf `timed_out`.
- **Gewirkt (gemessen):** keine Maßnahme kann belegt werden. Ehrlich: Das Ergebnis dieses Termins ist vor allem die Messlücke.

## Maßnahmen (Besitzer, Messgröße, Aufwand)

| Maßnahme | Besitzer | Messgröße | Aufwand |
|---|---|---|---|
| Messwerkzeug `tools/laeufe-messen.mjs`: je Berliner Tag holen, bei Treffern ≥ 1000 das Fenster halbieren, Budget-Zähler, JSON-Ausgabe; ersetzt die Handschleife (Fehlerquelle dieses Termins) | Cloud-Bauer | Läufe geholt = `total_count`; Abrufe ≤ 150 | mittel |
| Job-/Schritt-Auszählung der roten Läufe (Fehlschritt je Workflow) in `tage.jsonl` aufnehmen (Maßnahme vom 24.11., „Als Nächstes“, noch offen) | Cloud-Bauer | Top-3-Fehlschritte je Workflow, wöchentlich | mittel |
| Mutationsprobe: Rot unterscheiden (Mutant überlebt / Infrastruktur) und im Lauf-Namen führen; die 13 Flakes auf gemeinsame Ursache prüfen (Cache, Auscheckung) | Bauer | rote Läufe ohne „überlebt“ = 0; Flakes ≤ 2/Woche | mittel |
| `aussehen-pruefen`: nur starten, wenn der PR-Kopf stabil ist (nach der Prüfkette) oder beim Push-Abbruch früh aussteigen | Bauer | Abbruchquote < 20 % (jetzt 68 %) | klein |
| `delta-wache` (4 von 5 rot) und `cloud-abgabe` (6 von 18 rot) Ursache lesen | Analyst | erste Fehlerzeile je roter Lauf | klein |
| Vorberichte außerhalb des Ignorierordners ablegbar machen oder im Bericht die Kennzahlen als JSON versionieren, damit Vergleiche möglich sind | Dirigent | Vorbericht im Checkout lesbar | klein |

## Offene Fragen

- F-Kandidat für Daniel nur bei Bedarf: keine (nichts Geld, Außenwirkung oder Umkehr).
- Soll ein Nachmessen mit vollständigen Tagen (05.12. und gekappte Fenster, Logs der roten Läufe) in der Cloud mit eigenem Budget laufen? Empfehlung: ja, nach dem Messwerkzeug.
