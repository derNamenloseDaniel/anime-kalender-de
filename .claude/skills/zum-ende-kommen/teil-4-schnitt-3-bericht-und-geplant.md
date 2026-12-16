# Zum Ende kommen (Daniel, 18.10.2026) — Schnitt, Ende-Bericht, danach, geplantes Ende

Teil 4 von 4 des Skills `zum-ende-kommen`; Einstieg: [SKILL.md](SKILL.md).

   **Warnung „Claude arbeitet noch“ beim Schließen (Beleg 06.12.2026, App-Code 18.35363.2 und `$LOCALAPPDATA/Claude/Logs/main*.log`).** Ursache ist ein gestoppter `ScheduleWakeup`-Wecker, nicht der Keep-Awake-Halt (die Fassung vom 05.12. nannte ihn, das war nur ein Begleitzeichen). `ScheduleWakeup({ stop: true })` markiert den Wecker in der App nur als gestoppt (Log: `/loop stopped by ScheduleWakeup`); die Prüfung beim Schließen beachtet die Markierung nicht und meldet die Sitzung als beschäftigt, solange der Termin des letzten Weckers oder die letzte Aktivität jünger als rund 16 min ist (Log: `beforeQuit: vetoed by before-quit interceptor`, beim nächsten Start `lost /loop or background work`). So am 29.11.–05.12. jeden Abend, zuletzt 05.12.: Wecker für 22:48 gestellt, Stopp 22:43, Antwort 22:46, Veto 22:51. Einen noch nicht gefeuerten Sitzungs-Cron meldet die App bei `CronDelete` sofort ab (06.12. 11:20: `cron … deleted (active: 0)` 5 s danach). Ein **gefeuerter** Einmal-Cron verschwindet aus `CronList`, die App zählt ihn aber ohne Log-Zeile weiter, bis Feuerzeit + rund 16 min vorbei sind (App-Code `mls`; Probe 06.12. 11:35: a27a440f feuerte 11:34, ein neuer Probe-Cron meldete `confirmed (active: 2)`).

   Daraus folgt:
   - Der autonome Modus weckt nur per einmaligem `CronCreate` (Skill `autonomer-modus`, Schritt 1), nie per `ScheduleWakeup`.
   - Im Schnitt `CronList` → `CronDelete` je Wecker → `CronList` leer.
   - Vor der Antwort `node C:/code/ai/__assets/tools/ende-bericht.mjs` lesen, Punkt „Kein Wecker hält die App“: Er nennt je Sitzung die Crons ohne `deleted` und frische `ScheduleWakeup`-Wecker. Ist er grün, darf die App sofort zu. Steht dort ein Cron, den `CronList` nicht mehr kennt, hat er gefeuert: „Schließen ohne Warnung ab <seine Feuerzeit + 20 min>; die Warnung davor ist gefahrlos, alles ist übergeben.“ Dasselbe mit dem Weckertermin bei einem `ScheduleWakeup`-Wecker (Altfall).
7. **Antwort an Daniel**, drei, vier Sätze:
   - was noch läuft und was ich damit tue;
   - wann der nächste Termin ist;
   - der Link zum Orchester-Kommentar aus Schritt 4 und die Startzeit der Routine (ohne Link ist die Übergabe nicht geschehen);
   - **das Ergebnis des Ende-Berichts**: entweder „Lokal läuft nichts mehr, Worktrees und Reste aufgeräumt“, oder die offenen ✗-Punkte mit dem, was daran hängt;
   - **wann die App ohne Warnung zu kann** (Abschnitt oben): „jetzt“ nur, wenn der Ende-Bericht „Kein Wecker hält die App“ grün meldet; sonst die Uhrzeit und dass die Warnung davor gefahrlos ist.

   Kein Footer, keine Liste des Erledigten.

## Danach, bis alles still ist

Jeder eintreffende Bericht wird wie oben abgeschlossen, die Übergabe danach im selben Zug nachgeführt (wer nicht mehr läuft, fliegt aus „läuft noch“). Ist nichts mehr offen, läuft der Ende-Bericht (Schritt 6) noch einmal, in der Übergabe steht „nichts läuft mehr“ und im Chat ein Satz mit seinem Ergebnis. Kein Wecker, keine Schleife — die Berichte wecken von selbst.

## Geplantes Ende („ende 23 uhr“, Daniel 18.10.2026)

Nennt Daniel eine Uhrzeit, gilt bis dahin der normale Betrieb; um die Uhrzeit startet der Schnitt von selbst, ohne dass er „ende“ schreiben muss.

1. **Sofort:** Uhrzeit als ISO mit Offset in `~/.claude/ende-um.txt` (z. B. `2026-10-18T23:00:00+02:00`), Zeile in `stand.md`, Daniel einen Satz bestätigen. Läuft ein autonomer Modus mit späterem Ende, gewinnt die frühere Zeit.
2. **Bis dahin:** Das Hook-Modul `ende-termin.mjs` meldet an jeder Eingabe „[Ende geplant HH:MM (in N min) …]“ — kein Wecker über diese Zeit hinaus, der letzte `CronCreate`-Wecker fällt genau auf sie. Neue Agenten nur, wenn ihr Bericht realistisch vorher kommt; sonst gleich in die Übergabe.
3. **Ab der Uhrzeit** meldet das Modul „[Ende fällig …]“: Schnitt wie oben, dann `ende-um.txt` löschen. Ohne diesen Wecker endet der Turn und nichts passiert — der Wecker ist der Auslöser, nicht der Vorsatz.

- **Reste (Lehre 125, 17.11.2026):** Was in einem Übergabeordner liegt, bekommt im selben Zug einen Besitzer (auswerten, sichern oder löschen), auch wenn es älter als der Auftrag ist. Was die Sitzung überdauern soll, liegt unter `C:/code/ai/__assets/notes/<thema>/` mit Löschbedingung; das Scratchpad ist nur für Wegwerfbares. Zum Tagesende eine Zeile „Reste von heute“.
