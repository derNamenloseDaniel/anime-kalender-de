# Nacht-Merger-Bilanz 10.11.–04.12.2026 (Auftrag nacht-merger-bilanz-0512)

Stand 05.12.2026 ~11:30 UTC. Methode: GitHub-REST, Stichprobe. **Alle Merger-Zahlen sind Untergrenzen** (nur 46 von 738 Nachtläufen gelesen).
Hinweis: die Aufgabendatei `…/ziele/2-autonomie/aufgaben/nacht-merger-bilanz.md` liegt in diesem Checkout nicht vor (Ordner `ziele` fehlt); der Auftrag stammt aus dem Prompt.

## Ergebnis in Kürze

- **Belegt vom Nacht-Merger gemergt: 56 PRs in 20 von 46 gelesenen Läufen**, davon **11** in den Nächten 10.–19.11. und **45** in den Nächten 20.11.–04.12.
- **Fehlmerges: 0 von 56** belegt (kein Revert-PR, kein Folge-PR mit Bezug auf eine der 56 Nummern, kein `nachpruefung-offen` an einer der 56). Quote 0/56 = 0 %, Obergrenze bei dieser Stichprobe unbekannt.
- **Meilenstein „Nacht-Merger in der Cloud“: ja, erreicht** (läuft als Actions-Workflow, nie auf Daniels Rechner, Riegel 3 je Lauf hält); nächster Schritt: Merger soll je Lauf eine Zusammenfassung ins Job-Summary/Artefakt schreiben, damit die nächste Bilanz keine 46 Log-Abrufe braucht, und der Engpass „REVIEW_REQUIRED“ (bis 48 PRs in einem Lauf ohne Prüfer-Urteil) gehört in die Prüfer-Kapazität.

## Erkennungsmerkmal (Beleg)

- Der Merger merget mit `gh pr merge --squash --subject "<Titel> (#n)" --match-head-commit` (`tools/nacht-merger-welt.mjs:43`), aufgerufen aus `tools/nacht-merger.mjs:256` und protokolliert als `GEMERGT #n: <Grund>` (`tools/nacht-merger.mjs:262`); Abweisungen als `ÜBERSPRUNGEN #n: <Grund>` (`:203`, `:227`).
- Token: `secrets.NACHT_MERGER_TOKEN` (`.github/workflows/nacht-merger.yml:48`), ein PAT von Daniel. Darum zeigt `merged_by` **immer** `derNamenloseDaniel` (gemessen an #5900, #5949, #5950) — **`mergedBy` unterscheidet den Merger nicht von Handmerges**. Einziges belastbares Merkmal ist die `GEMERGT`-Zeile im Lauf-Log (Schritt „PRs mergen“). Auch der Squash-Text taugt nicht (GitHub hängt die Commit-Liste an).
- Folge: Die Zählung geht nur über Lauf-Logs (1 Abruf je Lauf). PRs, die der Merger in nicht gelesenen Läufen mergte, fehlen hier.

## Umfang und Verfahren

- Nacht = 20:00–08:00 Europe/Berlin = **19:00–07:00 UTC** (Winterzeit, MEZ = UTC+1, im ganzen Zeitraum). Nachtbezeichnung = Datum des Abends (Nacht „03.12.“ = 03.12. 19:00 Z bis 04.12. 07:00 Z). Nacht 04.12. endet 05.12. 07:00 Z.
- PRs: Such-API je Tag (`merged:` je UTC-Tag, 2595 gemergte PRs 09.11.–05.12.; 40 Abrufe). Läufe: `actions/workflows/nacht-merger.yml/runs` (1490 Läufe seit 09.11., 16 Abrufe; stündlich bis 13.11., danach alle 20 min).
- Stichprobe: je Nacht die **2 Läufe, in deren 20-Minuten-Fenster vor einem Nacht-Merge eines nicht-Bot-PRs die meisten Merges liegen** (verzerrt zugunsten von Merges, daher Untergrenze für Nächte mit Merges; für Nächte mit 0 sind zwei Läufe kein Beweis für „nichts gemergt“). 23 Nächte × 2 (18.11., 02.12.: 1), 28.11. nicht gelesen (kein Nacht-PR) = 46 Logs, 0 Abruffehler.
- „Nacht-PRs“ = in der Nacht gemergte PRs ohne Bot-Autor und ohne `chore(data)` (Handmerges des Dirigenten, des Mergers, des Zugs zusammen).
- Spalten: Läufe = in der Nacht gestartete Merger-Läufe; Logs = gelesene; Kand. = größte Kandidatenzahl eines gelesenen Laufs (Kandidat = erfüllt alle Regeln aus `nacht-merger-wahl.mjs`, also auch Prüfer-Urteil ok); Zeit = UTC-Start der Läufe mit Merge; Gründe = häufigste Abweisungen (verschiedene PR je Nacht).

## Tabelle je Nacht

| Nacht (Abend) | Läufe | Logs | Nacht-PRs | Vom Merger gemergt (belegt) | Lauf-Start UTC | Kand. | Häufigste Abweisungen |
|---|---|---|---|---|---|---|---|
| 10.11. | 12 | 2 | 25 | 0 | – | 4 | Stufe 2 von Hand ×18; CHANGES_REQUESTED ×3 |
| 11.11. | 12 | 2 | 17 | 0 | – | 1 | Status BLOCKED ×7; Stufe 2 von Hand ×5 |
| 12.11. | 12 | 2 | 21 | 2 (#3627 #3637) | 22:00 | 3 | Stufe 2 von Hand ×23; Status DIRTY ×3 |
| 13.11. | 36 | 2 | 25 | 6 (#3652 #3664 #3698 #3626 #3665 #3749) | 19:55, 20:55 | 13 | Status BLOCKED ×13; Entwurf ×12 |
| 14.11. | 37 | 2 | 17 | 3 (#3883 #3884 #3888) | 00:35 | 4 | REVIEW_REQUIRED ×3; Workflow-Pfad ×1 |
| 15.11. | 36 | 2 | 15 | 0 | – | 1 | REVIEW_REQUIRED ×2; Status BLOCKED ×2 |
| 16.11. | 36 | 2 | 10 | 0 | – | 1 | Stufe 2 ohne Nachtrag ×2; Kette nicht aktuell ×1 |
| 17.11. | 36 | 2 | 12 | 0 | – | 1 | REVIEW_REQUIRED ×3; CHANGES_REQUESTED ×2 |
| 18.11. | 36 | 1 | 2 | 0 | – | 0 | Stufe 2 ohne Nachtrag ×1; REVIEW_REQUIRED ×1 |
| 19.11. | 36 | 2 | 11 | 0 | – | 1 | Stufe 2 ohne Nachtrag ×4; REVIEW_REQUIRED ×3 |
| 20.11. | 36 | 2 | 22 | 3 (#4426 #4430 #4433) | 02:55 | 5 | Stufe 2 ohne Nachtrag ×5; REVIEW_REQUIRED ×4 |
| 21.11. | 36 | 2 | 31 | 3 (#4510 #4515 #4517) | 22:55 | 6 | CHANGES_REQUESTED ×4; Riegel 3/Lauf ×3 |
| 22.11. | 36 | 2 | 40 | 6 (#4618 #4620 #4621 #4617 #4619 #4623) | 22:55, 23:35 | 6 | CHANGES_REQUESTED ×4; REVIEW_REQUIRED ×3 |
| 23.11. | 36 | 2 | 40 | 3 (#4773 #4819 #4822) | 05:35 | 6 | REVIEW_REQUIRED ×21; CHANGES_REQUESTED ×3 |
| 24.11. | 36 | 2 | 30 | 6 (#4955 #4956 #4964 #4968 #4969 #4970) | 05:35, 05:55 | 14 | Riegel 3/Lauf ×11; Stufe 2 ohne Nachtrag ×2 |
| 25.11. | 36 | 2 | 3 | 0 | – | 0 | Stufe 2 ohne Nachtrag ×1; REVIEW_REQUIRED ×1 |
| 26.11. | 36 | 2 | 21 | 1 (#5148) | 00:15 | 2 | REVIEW_REQUIRED ×48; CHANGES_REQUESTED ×5 |
| 27.11. | 36 | 2 | 6 | 2 (#5267 #5268) | 02:35 | 2 | CHANGES_REQUESTED ×3; Status BLOCKED ×1 |
| 28.11. | 23 | 0 | 0 | 0 | – | 0 | – |
| 29.11. | 36 | 2 | 34 | 0 | – | 1 | REVIEW_REQUIRED ×2; Bestandsbau ×1 |
| 30.11. | 26 | 2 | 49 | 3 (#5547 #5549 #5552) | 00:15 | 3 | REVIEW_REQUIRED ×7; CHANGES_REQUESTED ×2 |
| 01.12. | 20 | 2 | 35 | 6 (#5648 #5649 #5650 #5651 #5653 #5655) | 23:35, 23:55 | 6 | Riegel 3/Lauf ×5; kein Urteil zum Kopf ×2 |
| 02.12. | 2 | 1 | 5 | 0 | – | 1 | Status UNSTABLE ×1; Basis main: bei gelegtem Sammelzug nur zug oder main mit Label ausnahme ×1 |
| 03.12. | 28 | 2 | 52 | 6 (#5820 #5821 #5822 #5823 #5827 #5831) | 23:15, 23:35 | 4 | kein Urteil zum Kopf ×10; Status UNSTABLE ×8 |
| 04.12. | 26 | 2 | 32 | 6 (#5966 #5969 #5970 #5967 #5968 #5971) | 23:55, 00:55 | 12 | Riegel 3/Lauf ×10; Status UNSTABLE ×3 |

**Teilsumme Nächte 10.–19.11.:** 289 Läufe, 19 Logs, 155 Nacht-PRs, **11 belegte Merger-Merges** (12.11.: 2, 13.11.: 6, 14.11.: 3; 15.–19.11.: 0 in den gelesenen Läufen).
**Teilsumme Nächte 20.11.–04.12.:** 449 Läufe, 27 Logs, 400 Nacht-PRs, **45 belegte Merger-Merges**. (Summe 738/46/555/56.)
Lücken in der Laufzahl: 28.11. (23 Läufe, 0 Nacht-PRs) und 02.12. (nur 2 Läufe) — Hypothese, nicht geprüft: Kontosperre „spammy“ vom 28.11. (`tools/pr-einreichen.sh`, Notbremse-Kommentar).

## (a) Vom Merger gemergte PRs

Siehe Spalte „belegt“; Stufe-2-PRs trugen laut Merger-Log das Label `nachpruefung-offen` direkt nach dem Merge (`tools/nacht-merger.mjs:155`). Merges stets höchstens 3 je Lauf (Riegel), meist zwei Läufe hintereinander (z. B. 22.11. 22:55 + 23:35 Z → 6).

## (b) Liegengebliebene Freigaben

Nicht per PR gemessen (dafür wären je PR Kommentar-Abrufe nötig: Budget). Ersatzmaß aus den Logs: Kandidaten mit Prüfer-Urteil ok, die der Merger **nicht** mergte, weil der Riegel (3 je Lauf) griff — `ÜBERSPRUNGEN … Riegel: höchstens 3 Merges je Lauf, kommt im nächsten Lauf dran`: 13.11. ×4, 21.11. ×3, 22.11. ×3, 23.11. ×3, 24.11. ×11, 01.12. ×5, 03.12. ×1, 04.12. ×10. Verzögerung dort höchstens bis zum nächsten Lauf (20 min bzw. 60 min vor 14.11.); ob sie noch in der Nacht oder erst am Tag fielen, ist **nicht gemessen**.
Andere Gründe für „offen geblieben“ (Zahl verschiedener PRs über alle gelesenen Läufe aus den `ÜBERSPRUNGEN`-Zeilen, Mehrfachzählung über Nächte): REVIEW_REQUIRED (noch kein Prüfer-Ok) 151, Stufe 2 von Hand 60 (Zeilen in den Nächten 10.–12.11.; später lautet der Grund „Stufe 2 ohne Nachtrag“), Status BLOCKED 38, CHANGES_REQUESTED 37, Stufe 2 ohne Nachtrag des Dirigenten 27, Entwurf 25, UNSTABLE 19, kein Prüfer-Urteil zum Kopf 15, Bestandsbau committet 10, DIRTY 7, Daten-PR 3. Konflikt (DIRTY) 7, UNSTABLE 19 PR-Nennungen; ob davon welche ein Prüfer-Ok trugen, ist nicht gelesen.

## (c) Fehlmerges

- Revert-/Rücknahme-PRs im Zeitraum: **0**. Von 24 Titeln mit „revert/zurück/rückgängig“ ist keiner ein Revert (Wortgleichheit: „Zurückstellung“, „kehren zurück“ …), gelesen von Hand.
- Folge-PRs mit Bezug auf eine der 56 Nummern: 1 Titeltreffer, #5857 „docs(detektiv): … DD-19-Stand nach #5822/#5825“ — reine Doku-Nachführung, keine Reparatur.
- Label `nachpruefung-offen` im Zeitraum: nur #5949 und #5950 (beide Basis `zug`, gemergt 04.12. 20:41 Z bzw. 17:51 Z = 21:41 / 18:51 Berlin; #5950 liegt vor dem Nachtfenster, #5949 darin; **ob der Merger sie mergte, ist ungeprüft**, nicht in der Stichprobe). Nachprüfungskommentare vom 05.12. (04:53 Z, 11:29 Z, #5950): „ohne Befund“, Wirkung live nicht messbar. Die 56 belegten Merges tragen das Label nicht mehr; ob es nach der Nachprüfung entfernt wurde oder nie hing, ist **nicht belegt** (schwacher Beleg).
- Fehlmerge-Quote: **0/56 (Stichprobe, Untergrenze der Merges)**.

## Drei auffälligste Fälle

1. **26.11., Lauf 45915686065 (00:15 Z)**: `ÜBERSPRUNGEN … REVIEW_REQUIRED` für 48 verschiedene PRs in einem Lauf, 1 Merge (#5148). Die PRs warteten auf Prüfer-Urteile (Ursache der Welle nicht untersucht); der Merger war nicht der Engpass.
2. **24.11., Läufe 45554655778 / 45556925796 (05:35 / 05:55 Z)**: 14 Kandidaten, Riegel ×11, 3 + 3 Merges je Lauf. Die Freigaben lagen bereit; der Riegel 3/Lauf (Absicht, `nacht-merger.mjs:234`) kostete bis zu 20 min je 3 PRs. Gleiches 04.12. (Läufe 47450542383 / 47457869038, 12 Kandidaten, Riegel ×10).
3. **03.12., Lauf 47225641951 (23:15 Z)**: 10 PRs „kein Prüfer-Urteil zu diesem Kopf“ und 8 „UNSTABLE“ trotz 4 Kandidaten; 6 Merges (#5820–#5831) in zwei Läufen. Zeigt, dass nach Nachzügen (Kopf bewegt, Urteil am alten Kopf) Kandidaten wieder aus der Auswahl fallen (`nacht-merger.mjs:59`).

(Gegenstück ohne Merge: 15.–19.11. lieferte in 9 gelesenen Läufen 0 Merges bei 1–2 Kandidaten je Lauf; 10.–12.11. lehnte der Merger Stufe 2 mit „nur von Hand“ ab.)

## Offen / Grenzen

- 46 von 738 Läufen gelesen; die Zahl der Merger-Merges insgesamt ist höher als 56 (nicht bezifferbar ohne weitere ~690 Abrufe).
- „Erst am Tag gemergt“ (b) und `merged_by` je PR nicht gemessen; Prüfer-Ok-Kommentare nicht einzeln gelesen.
- Zeitzone: UTC+1 angenommen; Zeitstempel in der Tabelle sind UTC.

## Schätzung vs. Ist

Schätzung 25 min; Ist ≥ 5 min bis zum Tabellenstand (Hook-Systemzeit 11:28, `date` 11:32:50 Z), Endzeit nicht gemessen. **Abrufe: ~127 von 150** (Suche 10+40, Läufe 3+16, Logs 1+46, Einzelabrufe 7).
