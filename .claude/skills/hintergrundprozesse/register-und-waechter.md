# Muster: alles Asynchrone über das Register starten; Wächter

*Teil des Skills `hintergrundprozesse` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Starten jedes Hintergrundjobs.*

## Muster: alles Asynchrone über das Register starten
Werkzeug: `node C:\code\ai\__assets\tools\prozess-register.mjs` (Eintrag in `ai_agent_tools.md`). Register: `C:\code\ai\__assets\prozesse\register.json`, Logs `…\prozesse\logs\`.

```
node C:/code/ai/__assets/tools/prozess-register.mjs start --zweck "<was und warum>" --agent "<Agent/Sitzung>" --frist-min <N, höchstens 240> -- <Befehl> <Argumente>
```
Der Läufer startet den Befehl unsichtbar, schreibt Ausgabe in das Log, beendet ihn samt Kindprozessen bei Fristablauf (`taskkill /T /F`) und trägt das Ende ein. Das gilt für alles, was **nach der Antwort weiterläuft**: Skripte, Server, Beobachter, lange Tests. Harness-eigene Hintergrundbefehle (`run_in_background`) und Subagenten sind schon nachverfolgt (`ListAgents`, Panel), brauchen aber dieselbe Frist. Nie ein `&` im Befehl eines `run_in_background`-Aufrufs oder eines Vordergrund-Aufrufs: Der Harness meldet sofort „fertig“, der Prozess läuft unbeobachtet weiter oder stirbt mit der Shell (21.10.2026, Bauer 1760 und Dirigent bei der Merge-Reihe).

- `waisen [--beenden]` (10.10.2026): verwaiste Ketten (Eltern tot oder jünger, ≥ 10 min, nur Whitelist: build.ts, bau-vergleich, tsx, vite, playwright, npm/npx, Register); der Wächter meldet sie alle 5 min, beendet wird nur mit `--beenden`. Test: `node C:/code/ai/__assets/tools/prozess-register-test.mjs`.
- **`TaskStop` beendet Pipelines nicht sicher (21.10.2026):** Eine mit `bash skript | grep` gestartete Merge-Reihe lief nach `TaskStop` als Waise weiter (eigene PPID 1) und arbeitete parallel zur neuen. Nach jedem `TaskStop` mit `ps -ef | grep <skript> | grep -v grep` nachsehen und Reste per PID beenden (`kill <pid>`, nie Muster).
- **`bau-vergleich` in Bauer-Läufen nur über `prozess-register.mjs start`** (13.10.2026): Zweimal starb ein per `run_in_background` gestarteter Vergleich nach rund 10 min still, mit `ENDE 0` und ohne Urteilszeile. Unter dem Register lief er durch; belegt am 14.10.: die Prozess-Inventur hat 14 laufende Vergleiche lebender Agenten als Waisen beendet (`beenden.jsonl`); seit 14.10. zählt und beendet die Inventur keine Kette mehr, deren Befehls-Register-Marke (eigene oder die der wartenden Shell bis 3 s vor dem Start) zu einem Subagenten ohne `agent-ende` gehört (`prozess-inventur/zuordnung.mjs`, `agentBeendetSeit` aus `befehlsregister.mjs`); `minAlterMin` wieder 10. Ohne Zuordnung (Hauptsitzung, `( cmd & )`, mehrdeutig) gilt weiter die Altersregel. Ob er fertig ist, zeigt eine Zeile `^gleich:` bzw. das Urteil, nicht `ENDE 0`. Ein Grep auf `gleich:` trifft auch `bau-vergleich:`.
- Hooks starten seit 10.10.2026 ohne bash-Hülle (`"command":"node","args":[…]`, spart ~40 ms und 2 Prozesse je Aufruf). Monitor ist nicht im PreToolUse-Matcher: Schleifen-Sperre greift dort nicht (Monitor hat selbst ein Zeitlimit ≤ 30 min).
- Weitere Befehle: `list` (Register mit Lebenszeichen), `aufraeumen` (abgelaufene Einträge beenden, Register putzen), `verwaist [--kill] [--cpu-min N]` (python, bash-Wartschleifen und node mit ≥ 30 min CPU-Zeit ohne Eintrag, Kommandozeilen per VBScript-WMI über `cscript`, da `wmic` fehlt; `--cpu-min 0` zum Testen).
- `.cmd`/`.bat` (z. B. `npm.cmd`) lassen sich als Befehl angeben; der Läufer startet sie über `cmd.exe` (seit 10.10.2026; vorher scheiterte der Start mit EINVAL, der Eintrag blieb als „läuft (Läufer tot!)“ bis zur Frist stehen). Einträge ohne Läufer-PID gelten nach 30 s als tot, `aufraeumen` entfernt sie sofort und beendet einen noch lebenden Kindprozess samt Unterprozessen. Test: `node C:/code/ai/__assets/tools/prozess-register-test.mjs`.
- **Vor jedem Turn-Ende, Agenten-Bericht und Sitzungsende:** `list` ansehen, mit `aufraeumen` beenden, was nicht mehr gebraucht wird; Offenes samt Zweck in die Übergabe.
- **Subagenten-Aufträge** enthalten den Satz: „Jedes asynchrone Skript über `prozess-register.mjs start` mit Frist starten; vor dem Bericht `aufraeumen`; nichts läuft nach dem Bericht weiter.“

## Wächter
Der Hook `.claude/hooks/prozess-waechter.js` (UserPromptSubmit) meldet verwaiste Prozesse (Art, PID, CPU-Minuten, Kommandozeile) und abgelaufene Einträge in der nächsten Nachricht; wer die Meldung sieht, räumt auf (erst `verwaist` ansehen, dann `--kill`), ohne Daniel zu fragen, wenn der Prozess nachweislich aus einer Claude-Sitzung stammt (Befehlszeile `-` oder Register-Zuordnung), sonst fragen.
