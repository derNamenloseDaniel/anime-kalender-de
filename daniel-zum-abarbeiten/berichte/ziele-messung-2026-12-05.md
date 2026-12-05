# Ziele-Messung KW 47–49 (Stand 05.12.2026, Morgen)

Anlass: „ich sehe seit tagen keinen fortschritt im ziele-kasten“ (Daniel, 05.12.2026 08:03). Die Pläne der vier Ziele (Rangfolge seit 18.11.: Volle Daten > Autonomie > Fehlerfrei > Schnell live) liegen nur lokal bei der Hauptsitzung (im Repo gibt es `daniel-zum-abarbeiten/ziele/` nicht) und wurden seit 20./21.11. nicht nachgeführt. Hier stehen drei Kennzahlen, aus GitHub gemessen; die Hauptsitzung trägt sie ein. „Volle Daten“ ist nicht Teil dieser Messung.

Wochen: Mo–So, Europe/Berlin, nach `merged_at` bzw. Lauf-Start. KW 47 = 16.–22.11., KW 48 = 23.–29.11., KW 49 = 30.11. bis 05.12. (bis ca. 07:00).

## Ergebnis

| Kennzahl | Basis | Ziel | KW 47 | KW 48 | KW 49 |
|---|---|---|---|---|---|
| Autonomie: gemergte PRs ohne Hauptsitzung/Hand | – | – | 338 von 602 = **56,1 %** | 513 von 736 = **69,7 %** | 498 von 567 = **87,8 %** |
| dasselbe ohne die Daten-Bot-PRs | – | – | 60 von 324 = 18,5 % | 231 von 454 = 50,9 % | 289 von 358 = 80,7 % |
| Fehlerfrei: Prüfer-ok in Runde 1 (Code-PRs) | 43 % (13.11.) | 80 % | 224 von 323 = **69,3 %** | 305 von 419 = **72,8 %** | 259 von 319 = **81,2 %** |
| Schnell live: Median Push bis Deploy-Job fertig | 17,0 min (18.11.) | < 5 min | **8,3 min** (n 219) | **9,0 min** (n 344) | **9,6 min** (n 87) |
| dasselbe bis Lauf-Ende (inkl. Nachlauf `abschluss`) | – | – | 11,8 min | 12,8 min | 13,5 min |

Lesart: Autonomie und Fehlerfrei steigen, Schnell live verschlechtert sich seit KW 47 leicht (8,3 → 9,6 min). Schnell live erreicht das Ziel nicht, Fehlerfrei in KW 49 knapp.

## Rechenwege

Alle Abrufe nur lesend über die REST-Schnittstelle (`gh api`), Rohdaten im Scratchpad der Sitzung (nicht im Repo).

### (1) Autonomie

- Grundmenge: alle PRs mit `merged_at` in der Woche (REST `pulls?state=closed`, 2 600 geschlossene PRs seit 09.11., davon 2 489 gemergt; je PR `pulls/<n>` für `merged_by`). KW 47: 602, KW 48: 736, KW 49: 567 (Summe 1 905).
- Einordnung je PR, in dieser Reihenfolge:
  1. **Datenbot:** `merged_by` ist `anime-kalender-daten[bot]` (Daten-PRs der Läufe und die Fahrt-PRs des Zug-Fahrt-Workflows; Fahrt-PRs: Autor `github-actions[bot]`, KW 49: 27, vorher 0). Autonom.
  2. **Nacht-Merger:** Der Nacht-Merger (`nacht-merger.yml`) mergt mit dem Secret `NACHT_MERGER_TOKEN`, einem PAT; `merged_by` zeigt dann Daniels Konto, nicht ein Bot-Konto. Erkennbar daher nur am Protokoll: in jedem Lauf von `nacht-merger.yml` steht je Merge eine Zeile `GEMERGT #<PR>: …` (Schritt „Freigegebene PRs mergen“). Gelesen aus den Logs aller 1 276 Läufe seit 15.11. (`gh run view <id> --log`, einer nicht lesbar): 564 verschiedene PRs. Autonom.
  3. **Von Hand:** alles übrige, also `merged_by` = Daniels Konto ohne `GEMERGT`-Zeile. Das ist die lokale Hauptsitzung (auch Daniel selbst im Browser und Cloud-Agenten, die sein Token nutzen).
- Zählung: KW 47: Datenbot 278, Nacht-Merger 60, von Hand 264; KW 48: 282 / 231 / 223; KW 49: 236 (davon 27 Fahrt) / 262 / 69.
- Autonom-Anteil = (Datenbot + Nacht-Merger) / alle. Die zweite Zeile lässt PRs weg, deren Autor der Daten-Bot ist (KW 47: 278, KW 48: 282, KW 49: 209), weil Datenbot-Merges die Zahl hochtreiben, ohne dass sich Autonomie bei Code ändert; Fahrt-PRs bleiben drin.
- **Unsicherheit:** (a) „von Hand“ ist ein Rest: ein Nacht-Merger-Merge, dessen Lauf das Log nicht trägt (abgelaufene Aufbewahrung, 1 nicht lesbarer Lauf), zählt fälschlich als Hand; die Zahl der Hand-Merges ist eine Obergrenze. (b) Hand umfasst die Hauptsitzung nicht allein (auch Daniel, Cloud-Agenten mit seinem Token). (c) Die Basis 56,1 % in KW 47 ist ohne Vergleichswert; die Messung wurde noch nie gemacht.

### (2) Fehlerfrei

- Menge: gemergte PRs der Woche, deren Autor nicht der Daten-Bot ist und die mindestens einen Kommentar `**Prüfer-Review** für <Kopf> - Urteil: …` von `github-actions[bot]` tragen (Issue-Kommentare, `issues/<n>/comments`, erste 100). KW 47: 323, KW 48: 419, KW 49: 319.
- Runde 1 = das erste Prüfer-Review der Reihe, dessen Urteil mit `ok` oder `aendern` beginnt (Zeitreihenfolge). „nicht beurteilt, Kette lief noch“ (135 erste Reviews) und „nicht beurteilt, Basis offen“ (1) überspringt die Zählung. `ok, Checks rot: …` (20 erste Reviews) zählt als ok, weil das Urteil ok lautet.
- Ergebnis: ok KW 47: 224, KW 48: 305, KW 49: 259; ändern: 99, 114, 60.
- **Unsicherheit:** (a) Nur gemergte PRs: ein PR, der nach „ändern“ geschlossen und nie gemergt wurde, fehlt, das hebt die Quote. (b) Ein „ändern“ eines lokalen Prüfer-Agenten, das nicht als CI-Kommentar steht, fehlt. (c) Die Basis 43 % (13.11.) stammt aus einer Messung, deren Bericht (`prueftisch-delegation-*.md`) im Repo nicht liegt; Menge und Regel können abweichen, der Sprung von 43 auf 69 % ist also nicht ohne Weiteres Fortschritt. (d) Erste 100 Kommentare je PR genügen, das erste Urteil steht früh.

### (3) Schnell live

- Menge: Läufe von `deploy.yml` mit Auslöser `push` auf `main` und Ergebnis `success` (Läufe seit 15.11., tageweise abgerufen; 680, davon KW 47: 219, KW 48: 344, KW 49: 87). Übersprungene (Daten-Bot-Pushes), abgebrochene (90) und fehlgeschlagene Läufe (21, beide seit 15.11.) zählen nicht.
- Start = `created_at` des Laufs; bei PR-Merge-Commits (alle 650 Läufe) identisch mit `merged_at` des PR bis auf Sekunden (Gegenprobe: Median gleich).
- Ende (live) = `completed_at` des erfolgreichen Jobs `deploy_hart` bzw. `deploy_schlank` (`actions/runs/<id>/jobs`). Zweite Zeile: Lauf-Ende `updated_at` (mit dem Nachlauf `abschluss`, 3–4 min Kachelmessung).
- Median je Woche: live 8,3 / 9,0 / 9,6 min; Lauf-Ende 11,8 / 12,8 / 13,5 min.
- **Unsicherheit:** (a) Die Basis 17,0 min (18.11.) kennt Messweg und Menge nicht; die Zahlen sind nicht gleich definiert (am 18.11. zählten wohl auch Wartezeiten auf die Gruppe `pages`, die seit 18.11. nur noch am Deploy-Job hängt). (b) Abgebrochene Läufe (Nachfolger überholt sie) fehlen; ihr Commit wird mit dem Nachfolger live, später als hier gemessen. (c) Daten-Bot-Pushes werden erst über den Bestandsbau (`workflow_dispatch`, 126 erfolgreiche Läufe) live, nicht erfasst. (d) KW 49 hat bis jetzt nur 87 Läufe: der Median ist weniger belastbar.

## Befund zu den Plänen

Im Repo gibt es keine Datei, in der die Ziele-Pläne stehen; die Wachphase (Skill `autonomer-modus`, Schritt 2) hatte keinen Punkt dafür. Deshalb steht seit 20./21.11. kein Fortschritt im Ziele-Kasten, obwohl die drei gemessenen Zahlen sich bewegt haben. Regel: siehe PR (Punkt „Ziele“).
