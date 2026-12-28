## Vorprüfung fängt die häufigsten Prüfer-Auflagen vor dem Push (22.12.2026)

**Ausgewertet:** alle 790 Kommentare „Prüfer-Review“ vom 14.12. bis 22.12.2026, 17:26 UTC; 215 Urteile „aendern“ an 173 PRs. Runde 1: 171 „aendern“, 317 „ok“. Jedes Urteil hat genau eine Hauptklasse, von Hand gelesen und zugeordnet (Grenzfälle möglich):

| Hauptklasse | Urteile | mechanisch prüfbar |
|---|---|---|
| Kette rot durch den PR selbst | 27 | ja, betroffene Prüfungen lokal fahren |
| Logikfehler im Code | 26 | nein |
| Verdrahtung ungetestet (Aufruf ohne Test oder Mutant) | 25 | nur als Hinweis |
| Beleg „rot an der Basis“ fehlt (Lehre 152) | 20 | ja |
| Kette rot, Ursache auf zug (fast alle 18.12.) | 16 | Hinweis „auch auf der Basis rot“ |
| Doku falsch oder veraltet | 14 | teils (Größe, Zeilenbelege) |
| Diff zu groß, Prüfer sieht nicht alles | 13 | ja |
| Mutationsanker falsch | 10 | ja |
| Daten ohne tragenden Beleg | 9 | nein |
| Neue Logik ohne Mutant | 8 | nur als Hinweis |
| Überlebender Mutant | 7 | nein, die Probe dauert zu lange |
| Übrige (Umbau gemischt, Wächter ohne Aufrufer, Startgröße, Bilanz, CI-Beleg, Patch-Note-Text …) | 40 | – |

**Neu in `tools/pr-vorpruefung.mjs`:**

- **Rot-Beleg** (`tools/pr-vorpruefung-rotbeleg.mjs`): neuer oder erweiterter Test, Prüfling im Diff, im PR-Text weder „an der Basis rot“ noch „N Mutanten, alle rot“ → rot. Nur Mutantenbeleg oder neuer Aufruf ohne Mutant → Hinweis.
- **Ankerziel** (`tools/pr-vorpruefung-ankerziel.mjs`): der Anker trifft nach dem PR eine andere Quellzeile als vorher (die Nummer allein zählt nicht, 28.12.2026) → rot mit der richtigen Zeile. Absicht: Zeile „Anker: absichtlich – Grund“ im PR-Text.
- **Diff-Größe** (`tools/pr-vorpruefung-diffgroesse.mjs`): dieselbe Rechnung wie der Prüfer (`baueDiff`) → rot mit den fünf größten Dateien.
- **Betroffene Prüfungen** (`tools/pr-vorpruefung-betroffen.mjs`): feste Wächter je Pfad und Tests, die eine geänderte Datei nennen, bis zur Restzeit (110 s für die ganze Vorprüfung). Rot auch auf der Basis → nur Hinweis. Abschalten: `VORPRUEFUNG_TESTS=aus`.

Schon vorher geprüft und deshalb nicht neu gebaut: ungültiger Grund bei „Patch Notes: keine“, nicht genannte Dateien, gesenkte oder angehobene Version der Erweiterung.

**Rückrechnung** (Diff und Text am geprüften Kopf; spätere Änderungen an PR-Beschreibungen sind nicht sichtbar). „Verhindert“ zählt nur, wenn die Regel den Grund des Urteils trifft; einzelne dieser Urteile hatten noch weitere Gründe.

| Regel | verhindert | gute PRs der Runde 1 angehalten |
|---|---|---|
| Rot-Beleg | 5 | 2 von 316 (6852, 6994) |
| Ankerziel | 4 | 9 von 316; bei 7142, 7151 und 7397 war der Anker wirklich falsch, spätere Urteile (7289, 7155, 7370) beanstandeten dieselben Mutanten |
| Diff-Größe | 6 (4 PRs mit Urteil in Runde 1) | 0 von 316 |
| Betroffene Prüfungen | 10 von 17 nachgefahrenen roten Ketten | 0 von 24 guten PRs (Stichprobe: jeder 13.) |

Zusammen 25 von 211 rekonstruierbaren Urteilen, in Runde 1 23 von 168. Die Freigabequote der Runde 1 stiege damit von 65 % auf höchstens 70 %: das Ziel von 80 % erreicht die Vorprüfung allein nicht, weil Logikfehler und Verdrahtung beim Lesen auffallen, nicht im Muster.

**Verworfen, weil zu viele gute PRs träfen:** fehlende Startgröße bei `web/src`/`shared/` (21 gute PRs gegen 6 Auflagen), geänderte Datei ohne Mutant (37 gute PRs), Zahl der Überlebenden im Text (22 gute PRs).
