# Zum Ende kommen (Daniel, 18.10.2026) — Schnitt Schritte 5–7: Memory, Ende-Bericht, Antwort

Teil 3 von 4 des Skills `zum-ende-kommen`; Einstieg: [SKILL.md](SKILL.md).

5. **Übergabe schreiben:** Memory `project-uebergabe.md` überschreiben (nicht ergänzen), Zeile in `MEMORY.md` mitziehen. Inhalt:
   - Stand mit Datum und Uhrzeit, Daniels Wortlaut, Modus (autonom aus, Ruhemodus);
   - **was noch läuft und was bei welchem Ergebnis zu tun ist** („frei“ → mergen, „ändern“ → Auflagen eintragen);
   - Warteschlange in Reihenfolge (Verweis auf `stand.md`, nicht kopieren);
   - feste Termine und Crons, die nur in dieser Sitzung leben, samt Ersatzweg, falls die Sitzung endet.
6. **Ende-Bericht: lokal still und aufgeräumt** (Daniel, 03.12.2026: „sodass ich sicher sein kann, dass keine Warnung kommt, wenn ich die Claude-Windows-App schließe“; „auch dass lokale Worktrees aufgeräumt sind und sonstige Aufräumpflichten erfüllt“). Als letzter Werkzeugaufruf vor der Antwort `node C:/code/ai/__assets/tools/ende-bericht.mjs` (ändert nichts; Exit 0 = alles still). Er prüft:
   - Prozesse, die die lokale KI gestartet hat und die noch laufen (git, node, bash, sleep …, alles unter der Claude-App außer der eigenen Abfrage);
   - verwaiste Arbeitsprozesse, deren Elternprozess schon beendet ist und die das Schließen überleben;
   - offene Einträge im Prozess-Register;
   - Marker: autonomer Modus, `ende-um.txt`, Edge;
   - Worktrees der letzten 24 h mit ungesicherter Arbeit. Saubere Worktrees in der Frist baut der Hook selbst ab; der Altbestand erscheint als Zählzeile;
   - lose Dateien in `C:/code` und `C:/code/_worktrees`.

   Bei sanft bleibt stehen, was zu einer gemeldeten laufenden Arbeit gehört. Jede andere ✗-Zeile wird im selben Zug erledigt: eigene Prozesse beenden; Reste ins Scratchpad verschieben; ein Worktree mit fertiger Arbeit wird per PR gesichert, ein Generator-Rest verworfen. Was nur mit Daniels Ja geht (Sperre, Datenverlust), kommt als E-Zeile in `stand.md`. Danach den Bericht neu laufen lassen. Ein Zurücksetzen per Hand („ich glaube, da läuft nichts mehr“) ersetzt ihn nicht.

   **Warnung „Claude arbeitet noch“ beim Schließen (Beleg 06.12.2026, App-Code 18.35363.2 und `$LOCALAPPDATA/Claude/Logs/main*.log`).** Ursache ist ein gestoppter `ScheduleWakeup`-Wecker, nicht der Keep-Awake-Halt (die Fassung vom 05.12. nannte ihn, das war nur ein Begleitzeichen). `ScheduleWakeup({ stop: true })` markiert den Wecker in der App nur als gestoppt (Log: `/loop stopped by ScheduleWakeup`); die Prüfung beim Schließen beachtet die Markierung nicht und meldet die Sitzung als beschäftigt, solange der Termin des letzten Weckers oder die letzte Aktivität jünger als rund 16 min ist (Log: `beforeQuit: vetoed by before-quit interceptor`, beim nächsten Start `lost /loop or background work`). So am 29.11.–05.12. jeden Abend, zuletzt 05.12.: Wecker für 22:48 gestellt, Stopp 22:43, Antwort 22:46, Veto 22:51. Einen noch nicht gefeuerten Sitzungs-Cron meldet die App bei `CronDelete` sofort ab (06.12. 11:20: `cron … deleted (active: 0)` 5 s danach). Ein **gefeuerter** Einmal-Cron verschwindet aus `CronList`, die App zählt ihn aber ohne Log-Zeile weiter, bis Feuerzeit + rund 16 min vorbei sind (App-Code `mls`; Probe 06.12. 11:35: a27a440f feuerte 11:34, ein neuer Probe-Cron meldete `confirmed (active: 2)`).

   Daraus folgt:
   - Der autonome Modus weckt nur per einmaligem `CronCreate` (Skill `autonomer-modus`, Schritt 1), nie per `ScheduleWakeup`.
   - Im Schnitt `CronList` → `CronDelete` je Wecker → `CronList` leer.
   - Vor der Antwort `node C:/code/ai/__assets/tools/ende-bericht.mjs` lesen, Punkt „Kein Wecker hält die App“: Er nennt je Sitzung die Crons ohne `deleted` und frische `ScheduleWakeup`-Wecker. Ist er grün, darf die App sofort zu. Steht dort ein Cron, den `CronList` nicht mehr kennt, hat er gefeuert: „Schließen ohne Warnung ab <seine Feuerzeit + 20 min>; die Warnung davor ist gefahrlos, alles ist übergeben.“ Dasselbe mit dem Weckertermin bei einem `ScheduleWakeup`-Wecker (Altfall).
7. **Antwort an Daniel**, kurz:
   - was noch läuft, wie lange und was ich damit tue (sanft: Form in Teil 4);
   - wann der nächste Termin ist;
   - der Link zum Orchester-Kommentar aus Schritt 4 und die Startzeit der Routine (ohne Link ist die Übergabe nicht geschehen);
   - **das Ergebnis des Ende-Berichts**: entweder „Lokal läuft nichts mehr, Worktrees und Reste aufgeräumt“, oder die offenen ✗-Punkte mit dem, was daran hängt;
   - **wann die App ohne Warnung zu kann** (Abschnitt oben): „jetzt“ nur, wenn der Ende-Bericht „Kein Wecker hält die App“ grün meldet; sonst die Uhrzeit und dass die Warnung davor gefahrlos ist.

   Kein Footer, keine Liste des Erledigten.
