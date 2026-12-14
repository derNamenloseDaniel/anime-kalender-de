---
name: zum-ende-kommen
description: "Bei „zum ende kommen“, „feierabend“ (sanft) oder „ende“, „Schluss für heute“ (hart, PC aus): nichts Neues beginnen, Agenten sauber abschließen, Übergabe ans Nacht-Orchester, Memory."
---

# Zum Ende kommen (Daniel, 18.10.2026)

Zwei Modi; in beiden steht am Schluss eine Übergabe, mit der die nächste Sitzung ohne Nachfragen weitermacht.

**Sanft ist der Standard: „zum ende kommen“, „feierabend“, „nichts neues mehr“** (Daniel 23.11.2026 21:45: „mach sanft zum default, damit ich nur zum ende kommen sagen muss“).
- Nichts Neues anfangen, Wecker stoppen (Abschnitt „Was ab jetzt nicht mehr passiert“).
- Laufende Agenten bekommen sofort die Nachricht, an einem sauberen Punkt anzuhalten: Fertiges mit Nachtrag pushen, Halbfertiges als WIP pushen, Bericht schreiben, aufhören.
- Ihre Berichte schließe ich noch ab (Abschnitt „Was trotzdem zu Ende gebracht wird“); laufende Merge-Reihen und Remote-Läufe dürfen auslaufen.
- Der Schnitt (unten) läuft sofort, die Übergabe wird danach mit jedem Bericht nachgeführt; „nichts läuft mehr“ steht erst, wenn alles still ist.

**Hart: „ende“ allein, „Schluss für heute“, „sofort“, „hart“, „PC geht aus“ — der PC wird heruntergefahren** (Daniel 05.11.2026: „wenn ende dann ende. dann darf nichts mehr laufen“). Lokal läuft nichts weiter: Agenten schreiben ihre Übergabe und werden beendet, Merge-Reihen, Monitore und Hintergrundskripte sofort gestoppt (Kontrolle: Ende-Bericht, Schnitt-Schritt 6). „Was trotzdem zu Ende gebracht wird“ gilt nur, soweit es in Minuten erledigt ist; der Rest geht per Schnitt-Schritt 4 remote (GitHub Actions, Cloud) oder bleibt für morgen. Anlass: Eine Merge-Reihe sollte bis 01:34 laufen und blockierte das Git-Update, dazu 62 verwaiste `tail`/`grep`-Monitore.

**Mit Uhrzeit** („ende 23 uhr“): bis dahin normaler Betrieb, ab der Uhrzeit sanft, außer Daniel sagt hart (Abschnitt „Geplantes Ende“).

## Was ab jetzt nicht mehr passiert

- Kein neuer Bauer, keine neue Analyse, kein neuer Plan, kein neuer Punkt aus der Queue — auch nicht auf einem frei gewordenen Platz.
- Eine nächste Runde (R+1) nach einem Prüfer-„ändern“ wird **nicht** gestartet: Auflagen in `stand.md`, „beim nächsten freien Platz“.
- Autonomer Modus endet sofort: eigenen Marker `autonomer-modus/<Sitzungs-ID>.txt` löschen (die alte globale Datei liest niemand mehr; 19.10.2026 hielt sie den grünen Ball fälschlich leer), `CronList` und jeden offenen Wecker per `CronDelete` löschen, bis `CronList` leer ist (Schritt 6 sagt, warum der Wecker ein Cron ist und kein `ScheduleWakeup`).

## Was trotzdem zu Ende gebracht wird (zählt nicht als „neu“)

- Ein fertiger Bauer-Bericht wird abgeschlossen: `git status`, pushen (rebaster PR-Zweig mit `--force-with-lease=<zweig>:<alter SHA>`), Konflikt mit main mergen, Nachtrag per `gh pr comment --body-file`, CI abwarten (im Hintergrund), **Prüfer starten** — der Prüfer schließt die laufende Runde ab.
- Ein Prüfer-„frei“ oder eine von mir abgenommene Nachbesserung (eine Prüfrunde, 21.10.2026) wird gemergt, danach `git pull --ff-only`, `laeufe-aufraeumen --trocken`.
- Eine laufende Messung oder ein Lauf, auf den Daniel gerade wartet, wird ausgewertet und gemeldet.
- Daniels Fragen werden weiter beantwortet; ein neuer Auftrag von ihm hebt das Ende auf.

## Der Schnitt, sofort nach „ende“

1. **Bestand aufnehmen:** `ListAgents`/Aufgabenliste (wer läuft noch, woran), `CronList` (sitzungsgebundene Termine), `node C:/code/ai/__assets/tools/prozess-register.mjs aufraeumen --still` und `list`.
2. **Eigene Hintergrundbefehle** ohne Zweck beenden; nur die lassen, deren Ergebnis noch gebraucht wird.
3. **Lagebuch `.claude/dirigent/lage.md` und `stand.md` nachführen** (Skill `daniel-dateien-pflegen`): In-Arbeit-Kopf mit Uhrzeit und „Ende“, jede laufende Sache mit ihrem nächsten Schritt, Auflagen offener Runden, Termine als 📅-Zeile. Lehren aus den letzten Berichten verankern (bauer.md, pruefer.md, Skills).
4. **Übergabe an das Nacht-Orchester — Pflicht in beiden Modi, nie überspringen** (Daniel, 21.11.2026: „übergabe an nacht orchester – wie gestern“; 23.11.2026: „mach das zum teil des zum ende bringen befehls“, nachdem sie wegen fehlenden Labels als „optional“ ausgefallen war). Was über Nacht weiterlaufen soll, bekommt das Cloud-Orchester (Issue 4420, Routine `nacht-orchester`, Label `orchester-aktiv`; Grundauftrag und Rollen stehen im Issue), nicht die lokale Sitzung:
   - **Privates Repo zuerst hochladen, dann Label setzen** (Daniel, 14.12.2026: gemeinsamer Stand ohne doppelte Arbeit): `node C:/code/ai/anime-kalender-privat/sync.mjs hoch`. Es überträgt `stand.md`, Ziele, Jetzt-Dateien, Berichte zum Lesen, Vorrat, Lagebuch und `~/.claude/wissen` ins private Repo `anime-kalender-privat`. Ab dem Label führt das Orchester dort `stand.md` und Lagebuch selbst; lokal danach nichts mehr daran ändern.
   - Label und Routine prüfen (`gh issue view 4420 --json labels`; Routine per `RemoteTrigger get`). Nur der Dirigent nimmt das Label weg, wenn er übernimmt (Morgenstart); das Orchester endet nie nach Uhrzeit, auch im Sparbetrieb nicht (Daniel, 14.12.2026). Ist es trotzdem aus (Label fehlt, Routine `enabled: false`), ist das nie ein Grund, die Übergabe zu überspringen: `gh issue edit 4420 --add-label orchester-aktiv`, `RemoteTrigger update` mit `{"enabled": true}`, danach `next_run_at` lesen. Sparbetrieb nach dem Takt (`node tools/kontingent-takt.mjs <Wochenverbrauch aus get_usage>`, seit 13.12.2026 statt „über 85 %“): bei „sparen“ `gh issue edit 4420 --add-label orchester-sparen` (höchstens 3 Bauer, nur Sonnet, ohne Uhrzeit-Ende), sonst `--remove-label orchester-sparen`. **Das gilt für jeden nächtlichen Kommentar an 4420, auch ohne „ende“** (28.11.2026: Ergänzung um 02:28 gepostet, Label fehlte, das Orchester lief nicht, zwei Aufträge lagen bis zum Morgen).
   - Ist in der Lage (Kommentar 7055022750) die letzte Nacht „beendet“, braucht die neue Nacht einen Kommentar `## Nachtrag (Nacht <Datum>)`; nur er setzt die Lage zurück, eine Ergänzung allein startet keine neue Nacht. Läuft die Nacht schon, stattdessen `## Ergänzung (Nacht <Datum>, Übergabe Dirigent <HH:MM>) — ersetzt nichts`. Beides per `--body-file`. Inhalt: **A. Angefangenes zuerst.** Je offener PR die Nummer und der Kopf, der Stand (abgenommen, Nachbesserung läuft, Kette rot), die Kommentarkennung der Auflagenliste, wer mergt (Nacht-Merger mit Nachtrag zum Kopf, siehe `tools/nacht-merger-wahl.mjs`) und die Lehre, die nach dem Merge anzuhängen ist. Dazu jeder laufende Cloud-Auftrag mit Name und dem, was er liefert. **B. Neue Aufgaben**, fortlaufend nummeriert, jede mit Pfad und Zeile aus einer Werkzeugausgabe und dem Test, der rot sein muss: **alles remote Machbare** aus `stand.md` („In Arbeit“, dann „Als Nächstes“, in deren Rangfolge) und aus den Vorschlägen des letzten Nachtberichts. Das Orchester kann `stand.md` nicht lesen; was nicht im Kommentar steht, existiert für die Nacht nicht. Nie nur auf alte Listen verweisen (23.11.2026: Verweis auf „Reste der letzten Nacht“ ergab 0 Aufgaben; Daniel: „warum nicht alles was remote machbar ist dem orchester verfügbar machen?“). **C. Grenze (seit 09.12.2026 60, Daniel 20:40 „e156 ja 60“ und „und permanent lösen“; vorher 25 seit 01.12.2026 nach Schreiblast-ALARM PRs 80/20, davon 59 Orchester; die 25 kostete 05./06.–08./09.12. je Nacht 2–8,4 h Stillstand):** höchstens 60 neue PRs je Nacht (gleich der harten Tagesgrenze in `tools/pr-einreichen.sh`); warnt GitHub erneut (Spam-Markierung, Sperre), setzt der Dirigent sie selbst auf 25 zurück und meldet es; gleichartige Kleinaufgaben (Farbklassen, Zerlegen, Belege gleicher Art) bündelt ein Bauer zu einem PR mit mehreren Dateien. Der Daten-Bot allein liefert ~20 PRs/Tag, das Budget 80 (`tools/tageskennzahlen-schreiblast.mjs`, 20 Bot + 60 Orchester) zählt ihn mit. **Nicht anfassen:** offene F-Fragen an Daniel.
   - Nachträge nach dem Start gehen als `## Ergänzung` an Issue 4420; das Orchester liest sie beim nächsten Wecken (22.11.2026, `docs/wissen/cloud-orchester.md`, „Ergänzungen und Bauer-Weg“).
   - Auch eine bereits abgenommene PR, die nur noch auf CI wartet, gehört in A. Der Nacht-Merger nimmt sie mit; eine lokale Merge-Wache endet bei hart sofort, bei sanft darf eine schon laufende Reihe auslaufen.
   - Lokal Gebundenes (Meldungskopie, Worker-Deploy, Edge, Mods) kommt nicht in den Kommentar, sondern als Zeile in `stand.md`.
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

   Jede ✗-Zeile wird im selben Zug erledigt: eigene Prozesse beenden; Reste ins Scratchpad verschieben; ein Worktree mit fertiger Arbeit wird per PR gesichert, ein Generator-Rest verworfen. Was nur mit Daniels Ja geht (Sperre, Datenverlust), kommt als E-Zeile in `stand.md`. Danach den Bericht neu laufen lassen. Ein Zurücksetzen per Hand („ich glaube, da läuft nichts mehr“) ersetzt ihn nicht.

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
