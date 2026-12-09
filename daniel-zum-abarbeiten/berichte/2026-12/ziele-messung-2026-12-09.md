# Ziele-Messung KW 50 (Stand 09.12.2026, Mittag)

Auftrag ziele-tagesbericht-0912 (Cloud-Lauf). Messweg wie `ziele-messung-2026-12-05.md`, Abweichungen unten je Kennzahl begründet. KW 50 = Mo 07.12. 00:00 bis Mi 09.12. ca. 14:00 (Europe/Berlin), also ab 06.12. 23:00Z, nach `merged_at` bzw. Lauf-Start. Vergleich mit KW 49 vom 05.12. (30.11. bis 05.12. ca. 07:00). Alle Abrufe lesend über REST (`gh api`), Rohdaten im Scratchpad der Sitzung (nicht im Repo). Verbrauch dieser Messung: rund 330 Abrufe.

## Ergebnis

| Kennzahl | Basis | Ziel | KW 49 (05.12.) | KW 50 (09.12.) | Richtung |
|---|---|---|---|---|---|
| Autonomie: gemergte PRs ohne Hauptsitzung/Hand | – | – | 498 von 567 = 87,8 % | 150 von 169 = **88,8 %** | ↑ +1,0 Pkt. |
| dasselbe ohne die Daten-Bot-PRs | – | – | 289 von 358 = 80,7 % | 85 von 103 = **82,5 %** | ↑ +1,8 Pkt. |
| Fehlerfrei: Prüfer-ok in Runde 1 (Code-PRs) | 43 % (13.11.) | 80 % | 259 von 319 = 81,2 % | 79 von 90 = **87,8 %** | ↑ +6,6 Pkt. |
| Schnell live: Median Push bis Deploy-Job fertig (Messweg 05.12.) | 17,0 min (18.11.) | < 5 min | 9,6 min (n 87) | **offen**: n = 0 | – |
| Ersatz: Fahrt-Merge auf `main` bis Deploy-Job fertig | – | – | nicht gemessen | **2,2 min** (n 13) | nicht vergleichbar |
| Ersatz: Merge nach `zug` bis Deploy-Job fertig (Code-PRs) | – | – | nicht gemessen | **98 min** (n 84) | nicht vergleichbar |
| Volle Daten | – | – | nicht gemessen | **offen** (kein Messweg am 05.12.) | – |

Lesart: Autonomie und Fehlerfrei steigen weiter, Fehlerfrei liegt über dem Ziel 80 %. Schnell live ist mit dem Messweg vom 05.12. nicht mehr messbar, weil Code seit dem Sammelzug nur noch über Fahrt-PRs nach `main` kommt (s. u.). Die Technik ist schnell (Fahrt bis live 2,2 min); für den einzelnen Code-PR dauert es bis live im Median 98 min, weil er auf die nächste Fahrt wartet.

## Rechenwege

### (1) Autonomie

- Grundmenge: alle PRs mit `merged_at` ab 06.12. 23:00Z (REST `pulls?state=closed&sort=updated&direction=desc`, 7 Seiten bis zurück zum 02.12.; ein PR mit späterem Merge hat auch ein späteres `updated_at`, die Menge ist also vollständig): 169. Je PR `pulls/<n>` für `merged_by` (169 Abrufe).
- Einordnung wie am 05.12., mit einer Änderung bei (2):
  1. **Datenbot:** `merged_by` = `anime-kalender-daten[bot]`: 77 (64 Daten-PRs, 13 Fahrten). Autonom.
  2. **Nacht-Merger:** `merged_by` = Daniels Konto **und** Label `nacht-merger`: 73 (70 Personenkonto, 2 `claude[bot]`, 1 Daten-App). Autonom. Statt der Lauf-Logs (am 05.12. 1 276 Logs) zählt das Label: Seit PR 6031 (05.12.) setzt der Nacht-Merger es nach jedem eigenen Merge und nur dann (`tools/nacht-merger.test.mjs:626`, `:632`), auch `tools/tageskennzahlen-rechnen.mjs:93` zählt so.
  3. **Von Hand:** `merged_by` = Daniels Konto ohne Label: 19 (18 Personenkonto, 1 Daten-App-PR).
- Autonom = (77 + 73) / 169 = 88,8 %. Ohne die 66 PRs mit Autor Daten-App: (13 + 72) / 103 = 82,5 %.
- **Unsicherheit:** (a) Ein Label, das jemand von Hand setzt, zählt fälschlich als Nacht-Merger; nicht geprüft (Gegenprobe gegen Logs würde rund 150 Abrufe kosten). (b) KW 50 hat erst 2,5 Tage; KW 49 6,3 Tage. (c) Wie am 05.12.: „Hand“ umfasst Hauptsitzung, Daniel und Cloud-Agenten mit seinem Token.

### (2) Fehlerfrei

- Menge: die 103 gemergten PRs ohne Daten-App-Autor; Issue-Kommentare (`issues/<n>/comments?per_page=100`, 103 Abrufe) von `github-actions[bot]` mit „Prüfer-Review“. Mit Review: 90; ohne: 13, alle 13 sind Fahrten (`github-actions[bot]`).
- Runde 1 = erstes Review mit Urteil `ok` oder `aendern` (zeitlich sortiert). In KW 50 kamen nur diese beiden Urteile vor (241 Reviews: 228 ok, 13 ändern), kein „nicht beurteilt“.
- Ergebnis: ok 79, ändern 11 → 87,8 %.
- **Unsicherheit:** wie am 05.12. (nur gemergte PRs; lokale Prüfer-Urteile ohne CI-Kommentar fehlen). Die Tageskennzahl `pruefer.runde1Prozent` misst anders (06.12.: 78,5 %, 07.12.: 82,5 %) und ist nicht dieselbe Zahl.

### (3) Schnell live

- **Messweg 05.12. nicht anwendbar:** `deploy.yml` hatte ab 06.12. 23:00Z 162 Läufe mit Auslöser `push` auf `main`, alle `skipped`, und 101 erfolgreiche Läufe mit `workflow_dispatch`. Grund: Code kommt nur noch über Fahrt-PRs (`zug-fahrt` → `main`) nach `main`, und die Fahrten mergt die Daten-App (`merged_by` = `anime-kalender-daten[bot]`, alle 13). Der Job `build` überspringt Pushes des Daten-Bots (`deploy.yml`, `if: !(github.event_name == 'push' && github.actor == 'anime-kalender-daten[bot]')`); ausgeliefert wird per `workflow_dispatch`.
- **Ersatz A, Fahrt bis live:** je Fahrt-PR (13) `merged_at` bis `completed_at` des erfolgreichen Jobs `deploy_hart`/`deploy_schlank` (`actions/runs/<id>/jobs`, 13 Abrufe) im ersten erfolgreichen `workflow_dispatch`-Lauf, der nach dem Merge startete und dessen `head_sha` den Fahrt-Merge-Commit enthält (`git merge-base --is-ancestor`). Median 2,2 min (1,5 bis 13,3 min; vier Läufe über 10 min). Jeder Dispatch startete 2 bis 3 s nach dem Merge.
- **Ersatz B, Merge nach `zug` bis live:** je Code-PR auf `zug` (92) der Squash-Commit auf `origin/zug` (Betreff endet auf `(#<n>)`), dann die erste Fahrt aus A, deren Merge-Commit ihn enthält; Ende wie A. 84 live, Median 98 min (17,6 min bis 21,1 h). 8 PRs (09.12. ab 06:10Z) waren zur Messung noch nicht live: seit der Fahrt 6362 (09.12. 06:12Z) gab es keine Fahrt mehr. Die längste Wartezeit entstand zwischen den Fahrten 6291 (08.12. 00:10Z) und 6293 (08.12. 21:58Z), knapp 22 h ohne Fahrt (am 08.12. galt ein Zug-Halt, vgl. PR 6309, 6330; Ursache hier nicht geprüft). Null API-Abrufe, nur git.
- **Unsicherheit:** (a) A und B sind andere Größen als die Zahl vom 05.12.; kein Vergleich. Welche der beiden das Ziel „< 5 min“ meint, entscheidet die Hauptsitzung. (b) B misst ab `merged_at` des PR (Basis `zug`), nicht ab Push. (c) Ein Fahrt-Merge, dessen erster passender Dispatch-Lauf scheiterte, würde mit einem späteren Lauf gemessen; in KW 50 gab es keine roten Dispatch-Läufe.

## Eintrag in die Pläne: offen

`daniel-zum-abarbeiten/ziele/<n>-*/plan.md` gibt es im Repo nicht (weder `origin/zug` noch `origin/main`; der Ordner liegt nur lokal bei der Hauptsitzung, Befund schon am 05.12.). Die Zahlen oben sind daher **nicht** in die Pläne eingetragen; die Hauptsitzung trägt sie ein (`**Kennzahl:**`-Zeile mit Datum 09.12.).

## `[bald]`-Aufgaben länger als 3 Tage: offen

Aus demselben Grund nicht messbar: Status und Datum der Aufgaben stehen nur in den lokalen `plan.md`. Liste (Aufgabe, seit wann, Vorschlag vergeben oder zurückstufen) muss die Hauptsitzung erstellen; Regel im Skill `autonomer-modus`, Schritt 2 („Ziele“).
