# Tagesbericht Samstag, 05.12.2026

Geschrieben am 06.12. Zahlen aus `tools/kennzahlen/tage.jsonl` (Zeilen 2026-12-05 und 2026-12-04, Tagesgrenze Europe/Berlin), Inhalte aus den gemergten PRs (`gh pr list`, 04.12. 23:00Z bis 05.12. 23:00Z, 106 Treffer) und aus `lehren.md` (Einträge vom 05.12.). Die Zeile 05.12. enthält erstmals `mergesNachtMerger`.

## Was geschafft wurde

106 PRs gemergt (Vortag 137), 62 davon von Hand und 4 vom Nacht-Merger (Zählung der Kennzahl). `gh pr list` liefert für dieselbe Grenze ebenfalls 106: 64 vom Personenkonto auf `zug`, 1 vom Personenkonto direkt auf `main` (6011), 1 von `app/claude` auf `zug`. Zusammen 66 = 62 + 4 der Kennzahl. Dazu 27 Daten-App-PRs auf `main`, 1 Daten-App-PR auf `zug` und 12 von `github-actions` auf `main` („chore(zug): Fahrt“). Zusammen 40 = Kennzahl App. Welche 4 PRs der Nacht-Merger gemergt hat, ist nicht belegt (die Kennzahl nennt nur die Zahl).

**Sammelzug:** 65 Hand-PRs liefen über `zug`, einer (6011) ging direkt auf `main`. Zwölf Fahrten brachten sie nach `main` (5984, 5990, 5994, 6003, 6017, 6025, 6033, 6041, 6051, 6058, 6065, 6071).

**Für Besucher**

- **Anzeige und Filter:** Listenfilter bleibt nach dem Neuladen erhalten (5967); Chip-Klicks im Filterfenster sind kein eigener Verlaufseintrag mehr (5986); The One Piece liegt hinter dem Toggle, Quarantäne stellt Verschobene zurück (6001).
- **Daten und Zuordnung:** Titipo Netflix mit unserer Zählung 1–26 (5966); The King’s Avatar Specials zählen nicht als Staffel (5969); Werk-Prüfung der Trailer führt Akzente und Makrons auf Grundbuchstaben zurück (5975); Aniverse-Pillen nehmen die Prime-Seite aus dem Handbeleg-Abo (6021); Claude-Lesungen mit Produktzusatz im Namen werden dem Titel zugeordnet (6069).
- **Erweiterung:** Disney+-Knopf zählt Gemeldete nicht als offen (6013); gewählte Treffer zeigen den Titel statt „Prime-Treffer“ (6045).
- **News:** Patch Notes 05.12. (5973).
- **Anime2You (F173):** Belastbare Claude-Vorschläge werden automatisch als Termin übernommen (6049); der Sammelartikel-Leser liest Disc-Tabellen, TV-Guide und fehlende Felder (6050); Leser-Aussagen gehen in die Übernahme, zuerst im Schatten (6057); der Regel-Router wird abgebaut, er war nie scharf (6056).

**Betrieb**

- **Nacht-Merger und Kette:** Nacht-Merger zieht einen PR hinter der Basis nach, prüft den Mutationsanker vor dem Merge und wartet bei Bestandsbau (5981); Ankerprüfung leitet die Basis selbst ab (5993); Label `nacht-merger` an eigenen Merges (6031); Kennzahl zählt Nacht-Merger-Merges getrennt (6035); Job-Abrufe mit `per_page=100` (6036); Datenbilanz gegen die Basis, rot bei unerklärtem Rest (6034), liest die Erklärungen der Fracht-PRs (6060); Herkunft nimmt einen gemergten `zug`-PR vor einer eingebetteten Revert-Zeile an (6011); Prüflisten mit `merge=union` brechen die Kette nicht mehr (5965); Push bis live unter 5 min (6032).
- **Wache und Messung:** Detektiv-Wache 05.12., 11 DD-16-Funde bekannt, toter DD-10-Schlüssel entfernt (5980); `--bekannt-schreiben --nur` erhält Einträge nicht gelaufener Regeln (5971); behobene Verbrauchsspitzen gelten als erklärt (6039); Cron-CPU je Trigger gemessen, Warnung auf Median und `exceededCpu` (6055); Ausbleiben-Fälle werden fortlaufend protokolliert (6062); Mängel-Zählung mit Δ-Ausnahme und Δ-behoben je Art (6009), Banner-Wechsel bei `bild-fremdsprachig` (5979); Läufe-Tabelle für den TBT-Drift-Wächter (5968); Wochenmessung „Freigabe in Runde 1“ (6044).
- **Test-Ratsche und Werkzeuge:** Ratsche für ungetestete Exporte in `pipeline/lib` (5982); direkte Tests für sechs ungetestete Funktionen (5988); Vorprüfung: neues Werkzeug ohne Test rot (5983); Mutationsliste `wissensbaum-erhalt` ohne Überlebende (5977); `bau-vergleich` versorgt `node_modules` (5978) und glättet ICS-DTSTAMP (5989); Auftrags-Vorflug prüft Vorbedingungen (6008); Budget-Tor für RemoteTrigger-Aufträge (6023); Prüfstand-Pillen zählen wie die Erweiterung (6012, 6020); `wissen-pfade` kennt „gelöscht“ und „noch nicht angelegt“ (5972, 5987).
- **Regeln und Hooks:** Merge-Riegel nennt den festen Weg `node tools/pr-mergen.mjs` (5998); Pre-Commit prüft `.claude/` auf Privates (6000); Ende-Skill nennt die Frist bis zum warnungsfreien Schließen (5997); Freigabe des Zug-Halts braucht Daniels E-Zeile (6064).
- **Wache und Berichte:** Wache durchgesehen (6022); Doku und Berichte: Ohne-Weg-Liste (5970, 6024, 6026), Amazon-Wiedervorlagen (6029), Nacht-Merger-Bilanz 10.11.–04.12. (6030), Anime2You-Messung und Bauplan (6038, 6040, 6046), Worker-Cron-CPU (6054), Fehlende Titel der Claude-Lesungen (6070), Prüftisch 05.12. (6006, 6007), Tageskennzahlen und Tagesbericht 04.12. (6002), Kernpunkte nachgetragen (6016), Kennzahlen KW 47–49 (6015), ADN-Folgenquelle nachgetragen (5974), tote Pfade in Wissensdateien (5985).

## Wo es Probleme gab

- **Bestandsbau 0,45 h rot (Vortag 5,5 h):** Besser. Belegt ist ein roter Lauf „Bestand — zusammenführen und bauen“ (Lauf 47477051846, 04:08Z bis 04:51Z, rund 0,7 h Laufzeit). Die Kennzahl nennt 0,45 h; die Differenz ist nicht erklärt. Ursache des Rots nicht belegt.
- **1 Revert, 1 Sammler-Rückstand (Vortag 5 und 5):** Belegt ist ein Commit „chore(data): Sammler-Stand zurückgenommen (9c4d3c65, b548e1b7)“, c1688f6b1f, 04:51:30Z auf `origin/main`. Er liegt eine Minute vor dem Ende des roten Bestandsbaus (04:51:50Z). Ob das zusammenhängt, ist nicht belegt. Der Grund der Rücknahme ist nicht belegt. Der Rückgang gegenüber dem Vortag ist eine Zählung; eine Ursache ist nicht belegt.
- **Rote Läufe 30 (Vortag 41):** Die Abfrage mit `gh run list --created` (Limit 1000) lieferte genau 1000 Läufe und reicht nur von 03:21Z bis 22:59Z; die Zeit davor im Fenster fehlt. Im Ausschnitt sind 24 Läufe rot (failure): 11 Mutationsproben, 7 „PR-Prüfkette“, 3 „Nacht-Merger“, 2 „Zug — Fahrt“, 1 Bestandsbau. Dazu 35 abgebrochene Läufe (cancelled), die nicht als rot zählen. Der Abgleich mit der Kennzahl 30 ist wegen des abgeschnittenen Fensters nicht belegt.
- **Prüfer Runde 1 sank von 83,1 % auf 71,2 %, Nachbesserungen je PR stiegen von 0,18 auf 0,38:** Basis 66 geprüfte PRs (Vortag 89). Die Ursache ist nicht belegt; eine PR-weise Auswertung der Nachbesserungen wurde nicht gemacht. Die Lehren vom 05.12. nennen keine Prüfer-Runde als Ursache.
- **Bau-Median stieg von 18,6 auf 23,8 min:** Die Ursache ist nicht belegt. Die Kette wurde dagegen schneller (6,57 min, Vortag 8,56), ebenso die grüne Kette bis Merge (0,33 h, Vortag 0,78 h).
- **Lehren stiegen von 3 auf 8:** Acht Einträge vom 05.12. in `lehren.md` (Zeilen 49 bis 56), die Zählung stimmt mit der Kennzahl überein. Der Anstieg ist an Einzelfällen belegt, eine gemeinsame Ursache ist nicht belegt. Die Fälle:
  - Zusage „App kann zu“ ohne Beleg aus dem App-Log (Ende 04.12. 22:08).
  - Windows-Kontoname im Skill-Pfad, erst in der CI gefunden (5997; Tor in 6000).
  - Bauer setzte beim Commit `core.hooksPath`, der Hook sperrte vorher (6002).
  - Mess-Auftrag leerte das GitHub-Kontingent: 0/5000 um 08:16, Merges und Läufe standen bis 08:23 (Routine ziele-messen-0512, 6015; Tor in 6023).
  - Zwei Cloud-Aufträge auf ungeprüfter Ursache (Amazon-Pille, Folge 6012, 6020).
  - Nachzug löste Doku-Konflikte blind mit „beide Seiten“ (6035, 6036).
  - Anime2You-Router gebaut, bevor die Ersparnis gemessen war (0 von 253 Artikeln, Router abgebaut mit 6056, Messung 6038, 6040).
  - Cloud-Auftrag auf eine nur lokal liegende Datei (`ziele/`), Bauer brach nach 48 s ab.
- **Nacht-Merger rot:** 3 Läufe „Nacht-Merger“ endeten rot (Ausschnitt 03:21Z bis 22:59Z). Grund nicht belegt. Mehrere PRs des Tages betreffen den Nacht-Merger (5981, 5993, 6031, 6035).

## Kennzahlen des Tages (gegen Vortag)

| Kennzahl | 04.12. | 05.12. |
|---|---|---|
| Merges (Hand / Nacht-Merger / App) | 137 (89 / – / 48) | 106 (62 / 4 / 40) |
| Story-Punkte | 265 | 182 |
| Prüfer: Freigabe in Runde 1 | 83,1 % (89 PRs) | 71,2 % (66 PRs) |
| Nachbesserungen je PR | 0,18 | 0,38 |
| Median offen bis Merge (Hand) | 1,26 h | 0,83 h |
| Median grüne Kette bis Merge (Hand) | 0,78 h | 0,33 h |
| Lehren | 3 | 8 |
| Rote Läufe | 41 | 30 |
| Bestandsbau rot | 5,5 h | 0,45 h |
| Reverts / Sammler-Rückstand | 5 / 5 | 1 / 1 |
| Median Bau / Kette | 18,6 / 8,56 min | 23,8 / 6,57 min |
| titles.json (gzip) | 849,5 KB | 849,5 KB |
| Wochen-Kacheln (gzip) | 12 KB | 12,6 KB |
| Offene PRs (Stau) | 5 (ältester 0,2 h, keiner über 24 h) | 6 (ältester 0,2 h, keiner über 24 h) |

Beim Vortag steht in der Zeile 04.12. kein Feld `mergesNachtMerger`; ein Nacht-Merger-Anteil des Vortags ist deshalb nicht belegt („–“).

**Auffällig:** Weniger Merges (106 gegen 137) und weniger Story-Punkte (182 gegen 265). Bestandsbau rot und Reverts gingen stark zurück. Dagegen sank die Freigabe in Runde 1 um 11,9 Punkte, Nachbesserungen je PR stiegen auf mehr als das Doppelte (0,18 auf 0,38), der Bau-Median stieg um 5,2 min und die Lehren stiegen von 3 auf 8. `titles.json` blieb gleich.

## Schreiblast (Wache gegen Tagesbudget)

Je Identität, Tag 05.12. Budget aus `tools/tageskennzahlen-schreiblast.mjs` (BUDGET: Läufe 500, PRs 20, Kommentare 80, Commits 30; Wache: WARNUNG ab Budget, ALARM über dem Doppelten).

| Identität | Läufe | PRs | Kommentare | Commits | Dispatches |
|---|---|---|---|---|---|
| Personenkonto | 639 | 66 | 82 | 87 | 134 |
| Daten-App | 1073 | 28 | 1 | 28 | 385 |
| github-actions[bot] | 269 | 13 | 222 | 39 | 256 |
| claude[bot] | 4 | 1 | 1 | 1 | 0 |
| **Summe** | 1282 (Gesamtzahl) | 108 | 306 | 155 | 775 |
| **Budget** | 500 | 20 | 80 | 30 | – |
| Vortag 04.12. (Summe) | 1454 | 135 | 417 | 184 | 824 |

Alle vier Größen liegen über dem Doppelten des Budgets (ALARM-Bereich): Läufe 1282/500, PRs 108/20, Kommentare 306/80, Commits 155/30. Gegenüber dem Vortag sind alle gesunken (Läufe −12 %, PRs −20 %, Kommentare −27 %, Commits −16 %, Dispatches −6 %; eigene Rechnung aus den Tabellenwerten). Die Läufe-Zellen ergeben zusammen 1985; die Kennzahl nimmt die Gesamtzahl 1282, weil ein Lauf bei zwei Konten zählen kann (wie am Vortag). Die PR-Summe 108 weicht von den 106 gemergten PRs ab (Zählweise nicht geprüft). Die 222 Kommentare von `github-actions[bot]` sind die größte Einzelzahl der Kommentare; woher sie kommen, ist nicht belegt.
