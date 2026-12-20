# Schritt 2 (2): Cloud-Aufträge, Ticket-Board, Regeln aktuell

*Teil des Skills `autonomer-modus` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: nach dem Einsammeln, beim Verteilen der Arbeit.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

   - **Cloud-Aufträge** (seit 14.11.2026): je Routine aus `daniel-zum-abarbeiten/cloud-register.json` `RemoteTrigger list_runs` in eine `runs.json` (Objekt: Routinen-Kennung → Antwort von `list_runs`; gelesen in `tools/cloud-auftraege.mjs` Z. 99/114), dann `node tools/cloud-auftraege.mjs uebersicht --register daniel-zum-abarbeiten/cloud-register.json --runs runs.json` (erzwungen: `.claude/hooks/cloud-stillstand-tor.js` verweigert `ScheduleWakeup`, solange ein offener Eintrag älter als 20 min ohne Übersicht der letzten 30 min mit seiner Routine ist; Anlass 07.12.2026; Auftrag ohne PR fertig: `… ende <id> --register …`) — jede `ALARM haengt`-Zeile bekommt in derselben Wachphase einen Besitzer; `idle` heißt nur „wartet“, nicht „fertig und gut“ — bei jeder idle-Routine zuerst den PR-Kommentar oder `list_runs` lesen (Lehre 213); `get_run_log` nie in der Hauptsitzung, nur ein Subagent liest es und gibt allein das letzte `result` zurück (ganze Logs füllten den Kontext bis zur Warnung, Lehre 292; Nachbesserung per `update` + `run` (startet eine neue Sitzung ohne Vorwissen: Auftrag vollständig, mit Zweig und PR; Lehre 214), sonst E-Zeile).
   - **Ticket-Board an die PRs angleichen:** `node C:/code/ai/ticket-board/bin/ticket.mjs abgleich --alle-projekte` (offen → in-arbeit, gemergt → bald-live, geschlossen → verworfen; seit 28.10.2026, vorher standen 13 Tickets „in Arbeit“ mit längst gemergtem PR).
   - **Regeln aktuell:** Regeln, Skills, Hooks und Mods liegen im Projekt (`.claude/`); ein gemergter PR gilt nach `git pull --ff-only` im Hauptordner, in laufenden Sitzungen nach Neustart (09.11.2026).
   - **Prüftisch:** in der ersten Wachphase des Tages den fälligen Bereich nach Skill
     `prueftisch` an einen Analysten geben (Daniel, 16.10.2026).
   - **Tagesbericht des Vortags:** in der ersten Wachphase des Tages zuerst in einem eigenen Worktree (nie im Hauptordner, er wird nur gelesen; 19.11.2026 schrieb der Lauf dort drei Dateien) `node tools/tageskennzahlen.mjs --anhaengen --lehren=<lehren.md im Hauptordner>` mit `run_in_background`, Ergebnis als PR „chore(kennzahlen)“ (nur der Vortag; der Volllauf kostet ~5000 Abrufe und leert das geteilte Kontingent, 16.11.2026; schreibt `tools/kennzahlen/tage.jsonl` und `daten.js` für die Kennzahlen-Ansicht), dann `daniel-zum-abarbeiten/berichte/JJJJ-MM/tagesbericht-JJJJ-MM-TT.md` schreiben, darin die Zeile aus `node tools/nacht-stillstand.mjs --zeile` (15.11.2026, PR 3932; Einzelheiten `docs/wissen/betrieb.md`, Abschnitt Tageskennzahlen).

   - **Ziele (05.12.2026, Daniel 08:03: „ich sehe seit tagen keinen fortschritt im ziele-kasten“; die Pläne standen 14 Tage still):** in der ersten Wachphase des Tages die Kennzahl jedes Ziels aus `daniel-zum-abarbeiten/ziele/<n>-*/plan.md` messen und mit Datum eintragen (nach Rangfolge, zuletzt: Token-Effizienz > Volle Daten > Autonomie > Fehlerfrei > Schnell live; Messweg `daniel-zum-abarbeiten/berichte/2026-12/ziele-messung-2026-12-05.md`). Jede Aufgabe mit Status `[bald]`, die länger als 3 Tage so steht, in derselben Wachphase vergeben (Bauer/Analyst) oder mit Grund zurückstufen.

   **Ein roter Lauf wird bemerkt, nicht gemeldet.** Daniel am 07.09.2026: „wann immer ein
   lauf fehlschlägt musst du selbst mitbekommen, anschauen, und handeln, und im anschluss
   status app säubern. jeder überprüfte lauf in status app muss aus status app auch wieder
   verschwinden." Zwei Läufe standen dort drei Stunden rot, beide durch meine eigenen
   Commits verursacht — bei jeder Wachphase sichtbar gewesen, wenn ich hingesehen hätte.
   - **Nebenbei beobachten** (Skill `prueftisch`, fünf Linsen: Performance, Stabilität, Effizienz, Last-Ort, Ideen) — auch Last auf Daniels PC (`prozess-inventur`, Anzahl Ordner unter `C:/code/_worktrees/`), und jeden Vorschlag der Agenten im selben Zug entscheiden.
3. **Arbeiten, bis nichts Grünes mehr offen ist** — nach `bis-nichts-mehr-offen-ist`. Eine
   Wachphase ist kein Statusbericht, sie ist eine Arbeitseinheit: **Arbeit an Subagenten
   delegieren, Berichte auswerten und nachprüfen, entscheiden, committen, ausliefern**
   (Skill `delegieren-und-parallelisieren`); selbst nur kleine Handgriffe.
4. **Erst dann den nächsten Weckruf setzen:** `CronList`, ein noch offener Wecker bleibt oder wird per `CronDelete` ersetzt (nie zwei), dann `CronCreate` wie in Schritt 1. Ein Cron feuert nur, wenn die Sitzung ruht; danach endet der Turn mit der Antwort.
