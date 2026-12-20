# Cloud-Orchester — Nachtbetrieb mit Cloud-Sitzungen

Stand 22.11.2026, 02:00 UTC (erste und zweite Nacht, Auftrag Issue 4420). Alle Zeiten UTC, jede Dauer aus zwei GitHub-Zeitstempeln.
**Wann lesen:** bevor ein Orchester (Routine + Bauer-Sitzungen) wieder aufgesetzt wird oder Aufgaben nachts in die Cloud gehen.

## Ablauf

- **Orchestrator:** eine dauerhafte Cloud-Sitzung (Routine, stündlich geweckt). Er vergibt Aufgaben, liest Berichte und Prüfer-Urteile, nimmt ab und pflegt den Lage-Kommentar im Auftrags-Issue. Er baut nicht selbst.
- **Bauer:** je Aufgabe ein Agent in der Orchester-Sitzung (Agent-Werkzeug, `run_in_background`, `isolation: worktree`, Sonnet, 5 gleichzeitig (seit 22.11.2026; jede Spanne über 15 min mit weniger kommt mit Grund in den Nachtbericht); nicht per `create_session`, siehe „Ergänzungen und Bauer-Weg“; die ersten zwei Nächte liefen noch mit `create_session`). Jeder öffnet einen PR mit Label `orchester` und meldet sich mit `## Bauer fertig · <Aufgabe> · PR <N>` im Issue.
- **Prüfer:** die PR-Prüfkette (CI-Prüfer schreibt „Prüfer-Review“ als Kommentar). Stufe 0/1 mergt der Nacht-Merger nach Bot-„ok“; Stufe 2 seit 27.11.2026 wie Stufe 0/1 (Nachprüfung danach, Label `nachpruefung-offen`; vorher nur mit `## Nachtrag (Abnahme Dirigent) — Kopf <9 Zeichen>` zum aktuellen Kopf); Workflow-PRs nur von Hand.
- **Wecken:** Ereignis-Monitor (Bash-Schleife, 120 s, Frist 30 min, bei jedem Wecken neu starten), dazu `ScheduleWakeup` 30 min als Rückfall und die stündliche Routine. Die Schleife ruft je Runde `node tools/orchester-monitor.mjs --stand <datei>` (seit 07.12.2026): neue Kommentare (`KOMMENTAR …`), PRs mit `mergeable_state=dirty` (`PR-DIRTY …`) und Köpfe ohne Check-Lauf nach 10 min (`PR-OHNE-CHECK …`), jede Zeile einmal; bei Exit 2 (gh-Fehler) steht der Fehler nur auf stderr, nie als Ereignis (Nachtbericht 07.12.: „Server Error“ wurde als Bot-Kommentar an 6202 gemeldet, die DIRTY-Sperre von 11 PRs blieb 02:36–10:00 unbemerkt).
- **Schalter:** Label `orchester-aktiv` am Issue, geprüft vor jedem Schreiben.

## Tagbetrieb (09.12.2026)

- **Anlass:** In der Woche 02.–09.12.2026 lagen von 94 h Cloud-Fenster nur 30,4 h unter Arbeit. Nach dem Selbst-Ende des Orchesters (~10:00 UTC) blieb es bis zum Morgenstart des Dirigenten 2,1 h, 5,6 h und 3,5 h still. Daniel gab den Vorschlag am 09.12.2026 um 17:38 mit „machen“ frei.
- **Regel:** Das Orchester vergibt, solange das Label `orchester-aktiv` gesetzt ist, auch tagsüber. Den Nachtbericht schreibt es beim ersten Wecken ab 10:45 UTC, einmal je Nacht, und arbeitet danach weiter. Was danach geschieht, steht in der Lage unter `### Tag`. Beim Morgenstart („start“) entfernt der Dirigent das Label; erst dann endet das Orchester (Schritt 1 des Auftrags). Steht dann noch kein Nachtbericht im Issue (Morgenstart vor 10:45 UTC), schreibt ihn das Orchester in Schritt 1 vor dem Ende, also beim nächsten stündlichen Wecken (so im Routine-Auftrag seit 09.12.2026); der Dirigent wertet ihn aus, sobald er da ist.
- **Sparbetrieb (seit 13.12.2026 nach Takt, vorher „über 85 %“):** Der Dirigent misst `node tools/kontingent-takt.mjs <Prozent>` (Grenze = 75 % × Stunden seit Reset Fr 01:00 Berlin / 156 h; ab Do 13:00 intensiv). Über Takt setzt er das Label `orchester-sparen`: höchstens 3 Bauer gleichzeitig, nur Sonnet (Haiku für Kleines), keine selbst gesetzten Aufgaben außer Ziel Volle Daten. Keine PR-Zahl als Token-Grenze (Daniel 13.12.2026: „ein pr kann 1 zeile code sein oder 200k zeilen“); die PR-Grenze 60 bleibt, nur als Schutz vor GitHub-Schreiblast. Unter Takt gilt Normalbetrieb (5 Bauer). Auch im Sparbetrieb gibt es kein Ende nach Uhrzeit (Daniel, 14.12.2026 00:18: „es soll nicht zeitlich limitiert sein, sondern bis du übernimmst … damit auch mal mehrere tage gearbeitet werden kann“): Das Orchester vergibt weiter, bis der Dirigent `orchester-aktiv` entfernt, und schreibt bei mehrtägigem Lauf je Tag einen Nachtbericht.
- **Routine:** Cron seit 14.12.2026 `CRON_TZ=UTC 25 * * * *`, also rund um die Uhr (vorher `25 22,23,0-16`, davor `0-7`); der Auftrag steht in der Routine (Routinen-Kennung trig_01WVBpUWZpqoJmP382XJoGdY, kein Code-Name), Schritte 4 und 7.
- **Messung:** `node tools/nacht-stillstand.mjs` (in Bau) misst je Fenster Arbeit und Stillstand (Lücke ab 30 min); die Zeile kommt in den Tagesbericht.

## Kontingent-Takt (13.12.2026)

- **Anlass:** Daniel, 13.12.2026 18:16, Wochenverbrauch 45 % am Sonntag: „es soll nur intensiv gearbeitet werden in den 12h vor reset (1 uhr jede woche freitag lokale zeit), ansonsten normaler arbeitstakt wie gewohnt“.
- **Regel:** Reset Fr 01:00 Europe/Berlin. Fr 01:00 bis Do 13:00 (156 h): Takt-Grenze = 75 % × Stunden seit Reset / 156; darüber Sparbetrieb, darunter Normalbetrieb. Do 13:00 bis Fr 01:00: intensiv, Restkontingent nutzen.
- **Werkzeug:** `node tools/kontingent-takt.mjs <prozent> [--jetzt <ISO>] [--json]`, Test `tools/kontingent-takt.test.mjs` (Zeitumstellung über Intl). Beispiel So 13.12. 18:16 bei 45 %: Grenze 31 % → sparen.

## Ergebnis der ersten Nacht (bis 03:40)

- 22 Aufgaben: 1 lokal übersprungen, 1 übersprungen (Vorbedingung fehlt), 4 ohne Netz nicht machbar bzw. nur am Datenstand, 3 ohne PR erledigt (Messung/Prüfung), 15 PRs eröffnet.
- Gemergt durch den Nacht-Merger: PR 4426 (02:57:01), 4430 (02:57:36), 4433 (02:58:10), 4421 (03:18:45), 4425 (03:19:20), 4434 (03:36:27).
- Bauer-Laufzeiten (Sitzung angelegt → Bericht): schnellste 65 s (A2, Prüfaufgabe ohne PR), typische PR-Aufgabe 7–16 min (A19 02:17:43 → 02:25:00, A13 01:47:19 → 02:03:58), längste 52 min (A8 01:31:24 → 02:23:27, zwei gestapelte PRs, Warten auf die Kette).

## Nachtrag bis 05:30

- Gemergt: PR 4439 (Doku, 03:56:36). Bis 05:30 sonst nichts, weil alle übrigen offenen PRs Stufe 2 ohne Auflagen (Abnahme Dirigent), Workflow-PR (4422) oder „Dirigent entscheidet“ (4436) sind.
- Abnahmen des Orchesters mit eigener Gegenprobe: PR 4422 (7055993334), 4426 (7055763000, nach main-Nachzug erneut 7056190428), 4421 (7056238363, erneut 7056361601), 4444 (7057794930).
- Längste Bauer-Laufzeit: A16 86 min (02:59:08 → 04:25:16), davon ca. 25 min ein Kettenlauf, den eine Patch-Notes-Wortzahl kostete, und ein Konflikt nach dem Merge von PR 4434.
- Ein Bauer ging untätig, bevor er berichtete (A16, Sitzung ab 04:22:47 untätig, Bericht dann doch 04:25:16): Bauer-Sitzungen beenden den Turn, solange die Kette läuft; der Bericht kommt nur, wenn sie wieder geweckt werden.
- Wiedervorlage A2 nach dem Tageslauf (Lauf 44863889605, success 04:26:46): „offen“ blieb 4. Ursache: der Plausibilitäts-Riegel von „JustWatch frisch“ verwarf das ganze Ergebnis („11 von 36 Treffern ohne Angebot … nichts geschrieben“), weil Wiederfunde ohne Angebot als leer zählten. Fix PR 4444 (abgenommen). Lehre: Riegel und Nachfrage (PR 4318) nie zusammen probiert; ein neuer Nachfrageweg braucht einen Lauftest gegen den Riegel.

## Was gut lief

- Cloud-Sitzungen als Bauer starten zuverlässig in Sekunden; vier parallel ohne Störung.
- Der Briefkasten im Issue (Bauer-Kommentar + Monitor) weckte den Orchestrator jeweils binnen 2 min.
- Der CI-Prüfer arbeitet im Abnahme-Modus sauber: zweite Runde prüft nur die Auflagen der ersten.
- Bauer finden echte Befunde am Bestand (A8: Spur-Kopf zeigte bei 697 von 912 Reihen zu viel; A13: Ausbleiben-Entscheidung 9,7–15,2 ms Median statt ≤ 5 ms).

## Was schlecht lief — Hänger und Blockaden

| von – bis | Dauer | Ursache | Beleg |
|---|---|---|---|
| 01:28 – offen | ganze Nacht | Netz der Cloud-Umgebung „Default“ ohne erlaubte Hosts: `anime-kalender.de`, TMDB, Wikipedia, AniList, Anime2You gesperrt (Proxy 403). Live-Messungen (A1, A14, A17) und Belegarbeit (A10, A22, Rest A8/A15) unmöglich. | Issue 4420: 7055128590, 7055143077, 7055341471; Frage 7055163585 |
| 01:36:30 – 02:03:20 | ≥ 27 min | Uhrabhängiger Mod-Test `.claude/mods/arbeitsliste/hooks/anzeige.test.ts` („Pane: Bereiche zu zeigen nur den Kopf …“) macht „Kette – Workflows 2“ an jedem PR rot; Neulauf um 01:50:25 ebenfalls rot, um 02:03:20 grün ohne Änderung. Jeder betroffene PR kostete eine Prüfer-Runde. | Job-Log PR 4421; Lauf 44850953648; PR 4428 grün; Fragen 7055318561, Nachträge 7055455813, 7055631921 |
| 01:59 | – | Auflagen ließen sich nicht an denselben Bauer zurückgeben: `SendMessage` an eine Cloud-Sitzung wird abgewiesen („credential … only for its own work“). Ersatz: neue Sitzung auf demselben Zweig. | Orchestrator-Sitzung 01:59 |
| 02:22:41 – 02:28:34 | 6 min | Fehlalarm des Orchestrators: Gegenprobe mutierte die erste Textfundstelle (Z. 70, Altcode) statt Z. 158 → unnötige dritte Runde an PR 4422. | PR 4422: 7055852078, Korrektur 7055941229 |
| 02:35:38 – 02:55:38 | 20 min | Nacht-Merger mergt nicht, sondern zieht main (Bestandsbau adb5b4819) in die PRs nach; neue Köpfe brauchen neue Kette, Stufe 2 eine neue Abnahme. | Lauf 44856745580; Abnahmen 7056190428, 7056361601 |
| 04:26:46 – 05:16 | 50 min bis Fix-Abnahme, Wirkung erst 22.11. | Tageslauf schrieb wegen des JustWatch-Riegels nichts; offen 4 statt 1. | Lauf 44863889605; Bericht 7057595132; PR 4444 |
| 03:54:58 – 04:25:16 | 30 min | Ansichten-Messung „Filterfenster am Rechner“ bestand auf main nur durch Rundung (Scroller 403/401 px); +1 px kippte sie (PR 4436). | Urteil 7056913189, Bericht 7057243467 |
| 01:36 – 03:05 | – | „PR-Aussehen – Lighthouse“ streut bei den Titel-Bytes um > 1 MB (4395 KB gegen 3245 KB), Neustart grün. | PR 4423, Bericht 7055866603 |

## Zweite Nacht 21./22.11.2026 (bis 02:00)

**Umgebung:** eigene Cloud-Umgebung „nacht-orchester“ mit Netz zu `anime-kalender.de`, TMDB (ohne Schlüssel 401), AniList, de.wikipedia (drosselt mit 429), Anime2You, GitHub und npm. Nicht erreichbar: `amazon.de`, `aniverse.de`, `fsk.de` (403), `anisearch.de` (403).

**Ergebnis:**
- 19 PRs durch den Nacht-Merger gemergt (`merged_at`, 21.11. 22:36:31 bis 22.11. 01:57:12, im 20-min-Takt): 4512, 4510, 4515, 4517, 4518, 4520, 4521, 4523, 4524, 4525, 4522, 4526, 4527, 4519, 4529, 4531, 4532, 4534, 4536.
- Offen beim Dirigenten: 4509 (berührt `bestand-bauen.yml`, Frage 7070221945, A1–A7 erfüllt) und 4533 (Frage 7071452470: Jahresgrenze sortiert vor der Terminstufe, `tools/maengel.mjs:59`).
- Ohne PR: Aufgaben 2 Chrono Crusade (7070216249), 9 Bakugan (7070323940), 10 B-Daman (7070558106); Nachschub Abenteuer auf dem Eis (7071249907), Akito 1 (7071274337), Demon Slayer 142329 (7071694597), Date A Bullet 111852 (7071718314), Dusk 195153 (7071735219), Rockman.EXE AXESS (7071747174), Grisaia 120892 (7071760470).
- Blockiert: Aufgabe 18 und die Lehren zu 4510 (`daniel-zum-abarbeiten/berichte/lehren.md` liegt nicht im Repo).
- Gemessen (Aufgabe 19, Protokoll 7070875480, 7071550276, 7072206841): `laufzeit` 307 → 14 → 13 (Erwartung −155; 4512 wirkte mit), `sprecher` 370 → 371 → 373 (Sprecherlauf bis 01:25 ohne Wirkung). Aufgabe 21: Live-Anbieterzeile Pokémon Horizonte „Staffel 1–3 · Staffel 4 Fg. 1“ wie erwartet (Live-Daten `generatedAt` 23:40:20).

**Was gut lief:**
- Die eigene Umgebung hob die Netzsperre der ersten Nacht auf; die Datenaufgaben 1 und 3–8 lieferten PRs.
- Bauer-Sitzungen waren schnell: Datenaufgaben brauchten wenige Minuten bis zum Bericht (Peter Pan: Sitzung 22:27:55, Bericht 7070237337).
- Prüfer-Agenten für Gegenproben fanden echte Lücken: 4515 (überlebender Mutant `continue`), 4533 (Sortierung).

**Hänger:**

| von – bis | Dauer | Ursache | Beleg |
|---|---|---|---|
| 22:49 – 23:09 | 20 min | Fünf Daten-PRs ohne Patch-Notes-Eintrag, Kette rot; je eine Auflagen-Sitzung. | 7070437049, 7070451298, 7070459738 |
| ganze Nacht | – | Auflagen nicht an denselben Bauer zurückzugeben (`SendMessage` an Cloud-Sitzung abgewiesen); je Auflage eine neue Sitzung. | Protokoll 7070466502 |
| 22:52 | – | Eine Auflagen-Sitzung startete nicht; der Zweigname war geraten. | – |
| 23:48 – 00:14 | 26 min | PR 4531: Kette zweimal rot an Mutationslisten (Anker nicht gefunden; Mutanten ohne `tests` 107 > 101). | 7071125668, 7071242448 |
| 00:15 – 00:36 | 21 min | 4519 und 4522 DIRTY nach Merges; Bauer mergte main nach. | Merger-Lauf 44965743231, 7071563507 |
| 00:26 – 01:29 | 63 min | 4534: Auflage per PR-Kommentar ohne Commit erfüllt, daher kein neuer Prüfer-Lauf, letztes Urteil blieb „ändern“; Prüfer per Dispatch neu angestoßen. | Lauf 44971467170, Protokoll 7072206841 |
| 00:39 – 00:46 | 7 min | Nachschub aus `maengel --top`: 9 von 10 Versuchen ohne PR, weil Quellen gesperrt; Nachschub angehalten. | 7071704348, 7071770846 |

## Verbesserungsvorschläge

1. **Netz (erledigt, zweite Nacht: Umgebung „nacht-orchester“):** Für Nacht-Orchester eine eigene Cloud-Umgebung mit erlaubten Hosts (`anime-kalender.de`, `api.themoviedb.org`, `graphql.anilist.co`, …) und Setup-Skript `npm ci` anlegen; die Default-Umgebung hat keines, jeder Bauer verlor Zeit mit `npm ci`.
2. **Mod-Test:** Stempel in `anzeige.test.ts` aus fester Uhr bilden; `uhr-in-tests` auf `.claude/mods` ausdehnen (Vorschlag A8).
3. **Rückgabe an Bauer (seit 22.11.2026 umgesetzt):** Bauer als Hintergrund-Agent (Agent-Werkzeug) statt Cloud-Sitzung — dann geht `SendMessage` für Auflagen.
4. **Stufe 2 ohne Auflagen:** Der Orchester-Auftrag erlaubt Abnahme nur nach umgesetzten Auflagen; reine Stufe-2-PRs mit Bot-„ok“ (4415, 4423, 4424, 4427, 4428, 4435, 4438) bleiben bis zum Morgen liegen. Entscheiden, ob der Orchestrator sie nach eigener Stichprobe abnehmen darf. **Entschieden 27.11.2026:** ja, nach Lektüre von Diff und Prüferbericht, Ablauf unten in „Nachprüfung nach dem Merge“.
5. **Reine Kommentar-PRs** in `pr-stufe` herabstufen (Vorschlag A21).
6. **Gegenprobe:** Mutanten nur per Zeilenanker setzen, nie per erster Textfundstelle.
7. **Monitor:** meldet `github-actions`-Kommentare; `## Frage`-Kommentare der Bauer meldet er nicht — mit aufnehmen.
8. **Patch-Notes-Pflicht** von Anfang an in jeden Daten-Auftrag schreiben (Hänger 22:49–23:09). **Seit 27.11.2026 (Issue 5209):** PRs in der Cloud nur über `bash tools/pr-einreichen.sh` (REST, fährt die Vorprüfung; rohes `gh api …/pulls` oder das GitHub-MCP umgeht sie, Wellen-PRs 5130–5146). Bei jedem Wecken zusätzlich `node tools/liegegut.mjs`: rote Ketten und „Welle …“-Zeilen gehören dem Nacht-Dirigenten, Ursache einmal am Kettenlog nachlesen, je PR ein Bauer mit derselben Auflage. **Seit 01.12.2026 (Sammelzug scharf):** Cloud-Bauer zweigen von `origin/zug` ab, `pr-einreichen.sh` reicht auf `zug` ein (keine PR-Tagesgrenze mehr); main nur mit `--ausnahme` bei Ausfall, falschen Daten live oder Sicherheit. Steht der Zweig `zug-halt` (ALARM in `node tools/laeufe-aufraeumen.mjs --trocken`), fährt kein Zug: selbst lösen (E152); seit PR 7246 hebt ihn eine grüne Probe auf (`docs/wissen/betrieb.md`, „Sammelzug“).
9. **Zweig der Auflagen-Sitzung** nur aus `pulls/<N> --jq .head.ref` nehmen, nie raten.
10. **Prüfer-Neustart**, wenn eine Auflage per Kommentar statt Commit erfüllt wird (`pr-pruefer-nachtrag.yml`, Job `neustart`).
11. **Nachschub** nur für Mängelarten mit erreichbarer Quelle; TMDB-Aufgaben über `claude-auftrag.yml` (die Umgebung hat keinen Schlüssel, siehe „Ergänzungen und Bauer-Weg“).
12. **Lehren-Aufgaben:** `lehren.md` ins Repo legen oder solche Aufgaben als „lokal“ markieren.
13. **Neue Mutanten** sofort mit `tests`-Eintrag anlegen (PR 4531).

## Nachprüfung nach dem Merge (27.11.2026, Issue 5209)

Seit 27.11.2026 mergt der Nacht-Merger Stufe 2 ohne Sondertor (Daniel hat F131 aufgehoben); der zweite Blick kommt danach. Anlass: 23 fertige Stufe-2-PRs lagen 8 753 min, weil nachts niemand den Nachtrag schrieb (Messung 25.–27.11.2026). Vorschlag 4 oben (Orchestrator darf abnehmen) ist damit erledigt.
- **Liste:** Der Merger setzt auf jeden gemergten Stufe-2-PR, der Dateien mit Nutzerwirkung ändert (`data/`, `web/`, `shared/`, `worker/`, `extension/`), das Label `nachpruefung-offen` (Protokollzeile `NACHPRÜFUNG OFFEN #<PR>`); bei reinem `tools/`, `docs/` usw. setzt er es nicht (Zeile `KEINE NACHPRÜFUNG #<PR> (keine Nutzerwirkung)`; 14.12.2026, Daniel, Antwort F-a). Bei jedem Wecken `node tools/liegegut.mjs` (Zeile `NACHPRÜFUNG OFFEN: …`) oder `gh api -X GET repos/derNamenloseDaniel/anime-kalender-de/issues -f labels=nachpruefung-offen -f state=all`.
- **Prüfen:** Diff des gemergten PR gegen Auftrag und Prüferbericht lesen (Auflagen einzeln), bei Daten-PRs eine Stichprobe am Beleg, nach dem Deploy die Wirkung live messen. Ohne Befund das Label entfernen (`gh api -X DELETE repos/derNamenloseDaniel/anime-kalender-de/issues/<N>/labels/nachpruefung-offen`) und einen Satz im PR kommentieren, was geprüft wurde.
- **Befund:** Fix-PR oder Revert (je nach Schaden, Revert bei falschen Live-Daten zuerst), der Mangel geht an den Auftrag zurück (`## Frage` oder neue Aufgabe im Auftrags-Issue); das Label bleibt, bis der Fix gemergt ist.
- **Grenzen:** Das Bot-Urteil zum Kopf, grüne Kette, APPROVED und CLEAN bleiben Bedingung des Merges; Workflow-PRs merged der Dirigent von Hand, außer er gibt sie mit `## Workflow-Freigabe (Dirigent) — Kopf <9>` für den Merger frei (Absatz unten). Ein altes `## Nachtrag (Abnahme Dirigent) — Kopf …` gilt weiter als Freigabe, wird aber für Stufe 2 nicht mehr verlangt.
- **Verworfene Freigabe:** Ein Main-Nachzug verwirft die Freigabe (Ruleset `dismiss_stale`, bleibt). Der Merger stößt die Prüfer-Übernahme dann selbst an (`ÜBERNAHME ANGESTOSSEN #<PR>` im Protokoll); `node tools/liegegut.mjs` zeigt Signal 14 „Freigabe verworfen nach Main-Nachzug“ und `WARTESCHLANGE: …`, wenn Prüfer- oder Freigabe-Läufe seit 30 min auf `queued` stehen. Bei Signal 14 ohne Anstoß: `gh workflow run pr-pruefer.yml --ref main -f pr=<PR>`; bei WARTESCHLANGE nichts neu starten (ein zweiter Lauf bricht den ersten ab), sondern warten und den Stau in `## Frage` oder im Nachtbericht nennen.
- **Wirkung:** Stufe-2-PRs mit Prüfer-Ok und grüner Kette sind nachts innerhalb von ≤ 40 min gemergt; Messung in der Nacht auf den 28.11.2026.
- **Workflow-Freigabe (10.12.2026):** Ein Kommentar, dessen erste Zeile mit `## Workflow-Freigabe (Dirigent) — Kopf <9 Zeichen>` beginnt, schreibt nur der Dirigent (Inhaber) nach eigener Abnahme der Workflow-Änderung; ein Bauer oder das Orchester schreibt ihn nie (der Merger wertet nur Kommentare des Inhabers mit Rolle OWNER). Ein Bauer.md-Eintrag entfällt, weil die Datei an der Grenze von 20000 Zeichen liegt.

## Ergänzungen und Bauer-Weg (22.11.2026)

- **Aufgabenliste:** der neueste `## Nachtrag (Nacht …)`-Kommentar an Issue 4420 plus alle späteren `## Ergänzung`-Kommentare. Das Orchester liest bei jedem Wecken alle Kommentare seit seiner Marke; sein Monitor meldet neue `## Ergänzung`/`## Nachtrag`-Kommentare. Eine Ergänzung mit VORRANG geht vor alle noch nicht vergebenen Aufgaben. Anlass: In der Nacht 21./22.11. blieben die Ergänzungen von 00:14/00:16 (Horizonte, Sitzungs-UI) bis zum Morgen liegen (Lehre 209).
- **Bauer nur als Agent:** das Orchester startet Bauer als Agent in seiner eigenen Sitzung (`run_in_background`, `isolation: worktree`), nie per `create_session`: jede so erzeugte Sitzung erscheint in Daniels Windows-Client (40 „bauer…“-Sitzungen am 22.11.2026). Der Remote-Konnektor ist seit 22.11.2026 aus der Routine entfernt.
- **Bauer-Worktrees räumen (Dirigent 20.12.2026, Frage 06:39; 5 h Platz-Stillstand in der Nacht zuvor):** direkt nach dem Schlussbericht, nicht erst bei Platzmangel. Ein Worktree unter `.claude/worktrees/` (entsteht erst zur Laufzeit, im Repo noch nicht angelegt) darf weg, wenn `git status --porcelain` leer ist und `git rev-list origin/zug..HEAD` 0 ergibt; die Agenten-Sperre eines beendeten Agenten hebt `git worktree remove -f -f` auf. Mit eigenem Commit gilt weiter E153/E157/E162 (Kopf in origin/<zweig> oder PR).
- **Aufgaben mit TMDB:** die Cloud-Umgebung hat keinen TMDB-Schlüssel, das GitHub-Secret `TMDB_API_KEY` gibt es. Solche Aufgaben laufen per `gh workflow run claude-auftrag.yml` (Eingaben `auftrag`, `zweig`, `zweck`), der den Schlüssel als env setzt. **Dauerfreigabe (Daniel 09.12.2026 14:54, „E155 ja - permanent lösen“):** Orchester und Dirigent starten `claude-auftrag.yml` ohne Rückfrage, solange der Auftrag in einem PR auf `zug` endet und nicht mergt; der Satz steht seit 09.12.2026 als „TMDB-AUFTRAG-FREIGABE“ im Routine-Prompt (vorher lagen Banner und Folgentitel als Frage E155 beim Dirigenten).
- **Nachschub** nur aus Mängeln, die aus der Cloud belegbar sind (aniSearch-Seiten, Amazon, FSK, aniverse sind remote gesperrt; 10 Versuche in der Nacht 21./22.11.2026 ergaben 1 PR).
- **Leerlauf ist verboten, Dauervorrat (seit 22.11.2026 12:09 UTC im Routine-Prompt):** Ist die Liste leer, vergibt das Orchester der Reihe nach aus (1) Rängen der Lösungskarte in `maengel.md` ohne PR, (2) Mängelarten `auto:anilist`/`auto:bau` mit offen > 0, (3) TMDB-Aufgaben über `claude-auftrag.yml`, (4) Funktionen über 80 Zeilen (`check:umfang`, Skill `zerlegen`), (5) alten Farbklassen (`design-klassen.mjs`). „Vorrat leer“ nur mit Beleg je Quelle; das ist ein Fehler. Anlass: Der alte Prompt erlaubte „Leerlauf im Bericht“, die Nacht 21./22.11. lag 01:59–07:30 UTC still (Lehre 210, Bericht `daniel-zum-abarbeiten/berichte/2026-11/orchester-durchsatz-2026-11-22.md`).

## Auftrag als öffentliches Issue (Bau 2 der Auftragsliste, 28.11.2026)

- **Auftrag = Issue:** Jeder Auftrag ist ein öffentliches GitHub-Issue (Repo ist öffentlich) mit Labels `auftrag` und `rang-1` bis `rang-5`, Abschnitten `## Ziel` und `## Fertig wenn`. Kein Name, keine Notiz, kein Zugang, kein Preis, keine Mailadresse, kein lokaler Pfad. `node tools/auftrag-issue.mjs anlegen --titel … --ziel … --fertig … --rang N`, `liste` (Rang, dann Alter), `schliessen <nr> --pr <nr>`. Nur REST über `gh api`; `gh` ist als Parameter injizierbar (Tests: `tools/auftrag-issue.test.mjs`).
- **Reservierung:** Kennung = Issue-Nummer, Zweig `claude/auftrag-<nummer>` (`tools/auftrag-reservierung.mjs`, Bau 1). `anlegen` nennt den Zweig. Eigene Arbeitszweige heißen nie `claude/auftrag-…`, das Räumen sieht sie sonst als Reservierung.
- **Privatteil nur im Startauftrag:** Private Teile stehen im Startauftrag der Sitzung (Routine-Prompt), Zugänge nur als GitHub-Secret (im Workflow) bzw. Cloud-Umgebungsvariable. Ein privates Zweit-Repo ist nur Reserve, nicht gebaut (Daniel, F163/F164).
- **Privat-Prüfung** (`tools/privat-pruefung.mjs`, reine Funktion): sperrt Mailadressen außer `kontakt@anime-kalender.de`, Windows-Benutzerpfade, Token-Muster (`ghp_`, `gho_`, `github_pat_`, `sk-`, `Bearer <Wert mit Ziffer>`, JWT `eyJ…`, AWS `AKIA`/`ASIA`, Hex ab 41 Zeichen — eine Git-SHA mit 40 bleibt erlaubt —, lange gemischte Zeichenfolgen ab 40), Geldbeträge mit Euro/Dollar und die Wörter aus `PRIVAT_MUSTER` (kommagetrennt, wörtlich, Groß-/Kleinschreibung egal). `anlegen` verweigert mit Exit 1 und nennt nur die Art. Die Umgebungsvariable `PRIVAT_MUSTER` steht als GitHub-Secret und in der Cloud-Umgebung, nie im Repo; Register: `data/zugangs-register.json`.
- **Workflow `auftrag-privat-pruefung.yml`** (issues opened/edited mit Label `auftrag`): gleiche Funktion; bei Treffer verliert das Issue `auftrag` und bekommt `privat-verdacht`, damit keine Sitzung es greift; Treffertext nie in Log oder Kommentar. Fehlt das Secret, läuft die Prüfung mit den eingebauten Mustern und schreibt eine Warnzeile. `privat-verdacht` setzt nur das Label: Öffentlicher Text und Bearbeitungsverlauf des Issues bleiben sichtbar, Abhilfe ist das Issue zu löschen bzw. den Inhalt von Hand zu entfernen. Die Prüfung läuft auch, wenn `auftrag` nachträglich als Label dazukommt (`labeled`). Ein Issue, das ein Workflow mit dem `GITHUB_TOKEN` anlegt, löst keinen Workflow aus: `anlegen` prüft deshalb vorher selbst.
- **Räumen** (`auftrag-zweige-raeumen.yml`, nur `workflow_dispatch`, Trockenlauf ist Voreinstellung; Weckplan-Eintrag steht noch aus): löscht `claude/auftrag-<n>`, deren Issue geschlossen ist oder deren letzter Zustand „frei“ älter als 7 Tage ist, dazu alle `claude/auftrag-test-*`; Ausgabe `geloescht/behalten/fehler`. Aus der Cloud geht Löschen nicht (403), im Workflow mit `contents: write` schon.
