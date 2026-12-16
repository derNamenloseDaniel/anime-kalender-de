---
name: hintergrundprozesse
description: "Vor jedem Skript oder Job im Hintergrund (run_in_background, Monitor, Schleifen, Dev-Server, Playwright): Register, Frist, Verbote, Aufräumen; auch Subagenten."
---

# Hintergrundprozesse: nichts läuft ohne Besitzer, Frist und Eintrag

**Anlass (10.10.2026):** Sechs `python.exe -` (Skript von der Standardeingabe) liefen 8–11 Stunden mit je ~4 % CPU, ohne dass jemand wusste, woher sie kamen: Reste von `python3 - <<EOF`-Aufrufen früherer Sitzungen (schon am 09.10. als Fehler Nr. 4 in den Hintergrundjob-Lehren notiert, aber nur als Regel, nicht erzwungen). Ein Hook reicht nicht; es braucht Register, Frist und Wächter.

**Anlass „bash-Wartschleifen“ (10.10.2026):** Vier `bash.exe` mit `eval 'until grep -q "<Marke>" <log>; do sleep 5; done'` liefen Stunden bei ~50 % eines Kerns (teils wartete `rtk grep` nie, weil `rtk` fehlte, die Marke kam also nie). `verwaist` und der Wächter kannten nur Python. Jetzt: `verwaist` erfasst python, bash-Wartschleifen (until/while/sleep ohne `timeout`) und node; der PreToolUse-Hook `schleifen-sperre.js` blockiert solche Befehle vorab (Test: `node .claude/hooks/schleifen-sperre-test.mjs`).

## Verbote
- **Kein `python`/`python3 -`, kein `node -` und kein Skript aus Heredoc/Pipe, das auf Eingabe wartet.** Skript als Datei ins Scratchpad schreiben (Write-Werkzeug) und ausführen; JSON mit `gh … --jq`, `node -e '…'` mit Datei oder `jq`.
- **Keine Schleife ohne Frist** (`while`/`until`/Polling). Wer wartet, nutzt einen einmaligen `CronCreate`-Wecker (nie `ScheduleWakeup`, Skill `zum-ende-kommen` Schritt 6) oder Monitor mit Grenze, bei Befehlen `timeout <s>`; jede Schleife endet mit Marke „FERTIG“ oder „TIMEOUT“.
- **Nie in einer Schleife auf eine Logzeile warten** (`until grep -q Marke log; do sleep …; done`): der Hook `schleifen-sperre.js` blockiert `until`/`while ... do` ohne `timeout <s>` oder Zähler. Statt dessen `Monitor` mit Grenze, einmaliger `CronCreate`-Wecker oder `prozess-register.mjs start`; wer wartet, wartet auf echten Zustand (`gh pr view --json state`), nie auf Text, den ein anderer Job vielleicht nie ausgibt.
- **Nie ein Skript ändern, das ein laufender Monitor ausführt:** Bash liest Skripte stückweise, die laufende Instanz bricht mit Syntaxfehler ab (28.10.2026, Wächter 2280). Erst die Monitore stoppen oder die neue Fassung unter neuem Namen anlegen.
- **Bash-Shell ohne `ls`/`cat`/`head`/`rtk`?** Der Shell-Snapshot hat dann ein Windows-PATH (`C:\…;C:\…`) statt `/c/…:`; Abhilfe und Ursache unten.
- **Ein Job je Ziel;** vorher `ListAgents`/Register ansehen, ob er schon läuft.

## Wann

Vor jedem Skript oder Job im Hintergrund (`run_in_background`, Monitor, Schleifen, Dev-Server, Playwright), auch in Subagenten; beim Aufräumen und bei Waisen.

## Schritte

1. Vorher `ListAgents`/Register ansehen: läuft der Job schon?
2. Über das Register starten: Zweck, Agent und Frist (höchstens 240 min) angeben (`register-und-waechter.md`).
3. Warten nur mit einmaligem Wecker oder Monitor, nie mit einer Schleife.
4. Am Ende aufräumen: `aufraeumen --agent <ID>` (`befehls-register-suche-und-kandidaten.md`); Inventur und Leck-Messung in `inventur-und-leck-messung.md`.

## Teile

- [register-und-waechter.md](register-und-waechter.md) — `prozess-register.mjs start` mit Zweck, Agent, Frist; Wächter-Hooks
- [inventur-und-leck-messung.md](inventur-und-leck-messung.md) — `inventur.mjs`, Kennzahl 0 Waisen älter 10 min, Fristüberzieher
- [befehls-register-suche-und-kandidaten.md](befehls-register-suche-und-kandidaten.md) — `suche`, `kandidaten`, wie das Register Befehle erfasst
- [befehls-register-aufraeumen-und-befund-path.md](befehls-register-aufraeumen-und-befund-path.md) — `aufraeumen --agent`, msys-Bäume, Fallstricke, PATH-Befund (Windows-PATH im Shell-Snapshot)
