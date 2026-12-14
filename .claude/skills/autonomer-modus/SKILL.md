---
name: autonomer-modus
description: "Wenn Daniel selbstständiges Arbeiten über einen Zeitraum aufträgt („autonomer modus bis 20 uhr“), auch bei „start“ allein: Wecker, Ablauf je Wachphase, Arbeitsquellen, Rückfragegrenzen."
---

# Autonomer Modus: der erste Handgriff ist der Wecker

## Warum es diesen Skill gibt

Am 06.09.2026 um 08:02 Uhr lautete der Auftrag: *„autonomer modus bis 20 uhr, entscheide
selbst was dem projekt am meisten hilft, und arbeite dann dran."* Gearbeitet wurde bis
**10:30 Uhr**. Daniels nächste Nachricht kam um **19:16 Uhr**: *„du hast vor 9h aufgehört zu
arbeiten."*

Dazwischen lagen **acht Stunden und sechsundvierzig Minuten**, in denen nichts geschah — nicht
weil die Arbeit ausging (der Footer führte weiter offene Punkte, Läufe warteten auf
Auswertung), sondern weil **niemand mich wieder angestoßen hat**.

Das ist der ganze Fehler, und er ist mechanischer Natur: Ein Turn endet, wenn die Antwort
steht. Ohne einen Wecker gibt es keinen nächsten. Ein Vorsatz („ich arbeite dann weiter")
ersetzt ihn nicht — er ist genau das „als nächstes mache ich X", das die Arbeitsregeln als
Abbruch benennen.

**Also: Der Wecker wird gestellt, bevor die erste Aufgabe angefasst wird.**

## Schritt 1 — Wecker stellen, sofort

Noch vor jeder Recherche, jedem Werkzeugaufruf zur Sache, jeder Planung:

1. **Endzeit bestimmen.** Aus dem Auftrag („bis 20 uhr" → heute 20:00). Die aktuelle Uhrzeit
   steht im `[Systemzeit: HH:MM Uhr]`-Vermerk am Prompt — sie wird gelesen, nicht geschätzt.
   **Standard-Ende: 23:30 Uhr, 30 Minuten vor Tagesende** (Daniel, 10.10.2026) — gilt immer,
   wenn Daniel keine andere Endzeit nennt; nicht nachfragen. Nennt er eine, gilt seine. Auch
   bei „weiter“ in einer neuen Sitzung mit Übergabe „Autonomer Modus“ wird der Modus mit
   diesem Ende gestartet. Ein autonomer Modus ohne Ende gibt es nie.
   **„start“ allein ist der Morgenstart** (Daniel, 24.11.2026: „das ‚weiter. autonomen modus starten‘ was ich jeden morgen sage, soll auch mit ‚start‘ funktionieren“). Er bedeutet dasselbe wie „weiter, autonomen Modus starten“: Ende 23:30, Orchester ablösen (ab 10.12.2026 heißt das: `gh issue edit 4420 --remove-label orchester-aktiv`, sonst arbeitet es tagsüber weiter; Abschnitt „Tagbetrieb“ in `docs/wissen/cloud-orchester.md`), Nachtbericht auswerten, sobald er im Issue steht (fehlt er beim Morgenstart, schreibt ihn das Orchester beim nächsten Wecken nach dem Entfernen des Labels, also binnen einer Stunde; bis dahin weiter nach Rang), dann nach Rang (`node tools/naechster.mjs`). Es startet nur die Schleife, nie einen Server oder Dauerlauf.
   **Übernahme vom Orchester (Daniel, 14.12.2026):** erst `orchester-aktiv` an Issue 4420 entfernen, dann `node C:/code/ai/anime-kalender-privat/sync.mjs runter`. Es holt, was das Orchester in `stand.md`, Lagebuch, Ziele und Wissen geschrieben hat, auf den PC; erst danach lokal schreiben.
2. **Prüfen, ob schon eine Schleife läuft** (`TaskList`). Zwei Schleifen auf denselben Auftrag
   wecken doppelt und arbeiten gegeneinander.
3. **Marker schreiben:** Endzeit (ISO, mit Offset) in `~/.claude/autonomer-modus/<Sitzungs-ID>.txt` (Sitzungs-ID = Name des Scratchpad-Ordners bzw. der Transkript-Datei; je Sitzung ein Marker, damit Routinen und andere Sitzungen nicht mitlaufen — Daniel, 14.10.2026)
   (Anzeige im Mod `arbeitsliste`: grün, solange die Zeit in der Zukunft liegt; jedes Beenden löscht die Datei).
4. **Wecker stellen: ein einmaliger Sitzungs-Cron, nie `ScheduleWakeup` und nie der `loop`-Skill:**

   ```
   CronCreate({ cron: "<M> <H> <Tag> <Monat> *", recurring: false,
                prompt: "Wachphase autonomer Modus (Wecker = einmaliger CronCreate, nie ScheduleWakeup): <Auftrag im Wortlaut> — autonomer Modus bis <HH:MM>" })
   ```

   Der Auftragstext muss die **Endzeit im Klartext** enthalten. Er wird bei jedem Wecken
   wörtlich zurückgereicht; steht die Endzeit nicht darin, weiß die nächste Wachphase nicht,
   wann Schluss ist. Die Uhrzeit ist Ortszeit aus `date`; Minute 0 und 30 meiden (der Planer zieht sie bis 90 s vor).

**Warum kein `ScheduleWakeup` (Beleg 05./06.12.2026, App-Code 18.35363.2 und `main.log`):** `ScheduleWakeup({ stop: true })` markiert den Wecker in der Claude-App nur als gestoppt (`/loop stopped by ScheduleWakeup`). Die Prüfung beim Schließen beachtet die Markierung nicht und zählt die Sitzung als „arbeitet noch“, solange der Termin des letzten Weckers oder die letzte Aktivität jünger als rund 16 min ist. Daniel bekam deshalb an vier Abenden in Folge die Warnung „Claude arbeitet noch“, zuletzt 05.12. 22:51, fünf Minuten nach der Ende-Antwort. Einen noch nicht gefeuerten Sitzungs-Cron meldet die App dagegen sofort ab: Probe 06.12. 11:20, `cron 70432c5b confirmed (active: 1)`, nach `CronDelete` 5 s später `deleted (active: 0)`. Ein gefeuerter Einmal-Cron zählt in der App noch bis Feuerzeit + ~16 min (Skill `zum-ende-kommen`, Schritt 6 nennt Daniel dann die Uhrzeit).

**Warum einmalig und nicht ein fester Takt:** Ein Takt von fünfzehn Minuten weckt auch
dann, wenn ein Lauf noch vierzig Minuten braucht — das sind drei Wachphasen, die nichts tun
können. Der einmalige Wecker wird je Wachphase neu dorthin gesetzt, wo er etwas vorfindet.

## Schritt 2 — was in jeder Wachphase passiert

Immer in dieser Reihenfolge:

1. **Zeit prüfen.** Systemzeit gegen die Endzeit. Ist sie erreicht oder überschritten:
   Abschluss (siehe unten), sonst weiter.
2. **Stand einsammeln**, ohne zu raten:
   - **zuerst das Lagebuch** `.claude/dirigent/lage.md` lesen und `git pull --ff-only` im Hauptordner (hält „Kalender heute“ in der Leiste aktuell); jede Änderung dieser Wachphase dort im selben Zug nachführen (19.11.2026)
   - `status.md` des Projekts (Abschnitte „In Arbeit", „Queue", Dauerauftrag)
   - `TODO.md`, falls vorhanden
   - laufende und fertige Läufe (`gh run list`), Ergebnisse auswerten, die seit dem letzten
     Wecken angekommen sind
   - `node tools/kennzahlen.mjs --pruefen` (Kennzahlen in `ARCHITEKTUR.md`; eine `⚠ WARNUNG`-Zeile heißt: ohne `--pruefen` neu erzeugen und committen)
   - **rote Läufe in einer Statusanzeige** — der Teil, den man am leichtesten übersieht,
     weil er nicht im Repo steht. Gibt es ein Aufräum-Werkzeug, wird es mit `--trocken`
     gefahren: Was es **nicht** von selbst abnimmt, ist genau das, was ich mir ansehen muss.
     Auch eine Warnung („WARNUNG im Verlauf …“, bis 16.11.2026 „ROT im Verlauf … warnung“) bekommt in derselben Wachphase einen
     Besitzer (Analyst oder Fix) — der Wochenlauf stand 6 Tage gelb, jede Wachphase sah ihn,
     keine handelte (18.10.2026). Ist sie geprüft und schon behoben, der nächste grüne Lauf aber noch Tage entfernt: mit `node C:/code/ai/__assets/tools/mit-lauf-token.mjs laeufe-aufraeumen C:/code/ai/anime-kalender-de --erledigt <lauf_id> --notiz "behoben durch …, Nachprüfung <Datum>"` abnehmen und die Nachprüfung als 📅 eintragen (23.10.2026); kommt sie mit jedem Lauf wieder: Eintrag in `tools/bekannte-warnungen.json` mit `bis` = Nachprüftermin als UTC-Tag, inklusive (26.11.2026); abgenommen wird nur, wenn jedes ` · `-Segment der Warnung bekannt ist.
   - **Auswertungs-PRs der Wache lesen, nicht nur mergen (16.11.2026):** Ein offener Punkt unter „echte Risiken und Lücken“ bekommt in derselben Wachphase einen Besitzer (Demon Slayer stand elf Stunden ohne Deutsch).
   - **Uhrzeiten (16.11.2026):** Jede Uhrzeit in `stand.md`, Lehren und Antworten stammt aus `date`, `merged_at` oder dem Systemzeit-Vermerk.
   - **Abbau-Block (16.11.2026):** Je Wachphase `node tools/maengel.mjs --top 20`, solange kein Abbau-PR offen ist.
   - **Worktrees (E140, 04.12.2026):** je Wachphase `node .claude/hooks/worktree-aufraeumen.js --liste`; ab 20 Worktrees unter `C:/code/_worktrees/anime-kalender-de/` `--abbau` (Dauerfreigabe: Daniel 04.12.2026, „E140 dauerhaft ja“, ohne Rückfrage; Satz im Git-Blatt `.claude/baum/bauen/regeln/git-und-projekte.md` folgt mit PR 5926; abgebaut wird nur, was auf origin liegt und außer erzeugbaren Resten nichts Ungesichertes hat)
   - Hintergrundaufgaben dieser Sitzung (`TaskList`)
   - **Rechnerlast:** `node C:/code/ai/__assets/tools/last-blick.mjs` — jede „ZU VIEL“-Zeile wird in derselben Wachphase behoben (Agent anweisen, Prüfkette serialisieren, Bauer-Zahl senken), nicht nur notiert; Daniel bemerkte 91 bash und Ruckeln vor mir (18.10.2026).
   - **Liegende PRs** (anime-kalender-de, seit 21.10.2026): `node tools/liegegut.mjs` — jede Zeile bekommt in derselben Wachphase einen Besitzer (Merge-Reihe, Nachbesserung in den Vorrat, Schließen mit Beleg); 13 PRs lagen bis zu 4 Tage, weil niemand hinsah. Schwellen seit 27.11.2026 (Wachphase alle 10–60 min): Ändern/Konflikt/rot 2 h, Freigabe grün unbemerkt 1 h, Entwurf/Stillstand 12 h; was länger liegt, ist ein Besitzerloser.
   - **Cloud-Aufträge** (seit 14.11.2026): je Routine aus `daniel-zum-abarbeiten/cloud-register.json` `RemoteTrigger list_runs` in eine `runs.json` (Objekt: Routinen-Kennung → Antwort von `list_runs`; gelesen in `tools/cloud-auftraege.mjs` Z. 99/114), dann `node tools/cloud-auftraege.mjs uebersicht --register daniel-zum-abarbeiten/cloud-register.json --runs runs.json` (erzwungen: `.claude/hooks/cloud-stillstand-tor.js` verweigert `ScheduleWakeup`, solange ein offener Eintrag älter als 20 min ohne Übersicht der letzten 30 min mit seiner Routine ist; Anlass 07.12.2026; Auftrag ohne PR fertig: `… ende <id> --register …`) — jede `ALARM haengt`-Zeile bekommt in derselben Wachphase einen Besitzer; `idle` heißt nur „wartet“, nicht „fertig und gut“ — bei jeder idle-Routine zuerst den PR-Kommentar oder `list_runs` lesen (Lehre 213); `get_run_log` nie in der Hauptsitzung, nur ein Subagent liest es und gibt allein das letzte `result` zurück (ganze Logs füllten den Kontext bis zur Warnung, Lehre 292; Nachbesserung per `update` + `run` (startet eine neue Sitzung ohne Vorwissen: Auftrag vollständig, mit Zweig und PR; Lehre 214), sonst E-Zeile).
   - **Ticket-Board an die PRs angleichen:** `node C:/code/ai/ticket-board/bin/ticket.mjs abgleich --alle-projekte` (offen → in-arbeit, gemergt → bald-live, geschlossen → verworfen; seit 28.10.2026, vorher standen 13 Tickets „in Arbeit“ mit längst gemergtem PR).
   - **Regeln aktuell:** Regeln, Skills, Hooks und Mods liegen im Projekt (`.claude/`); ein gemergter PR gilt nach `git pull --ff-only` im Hauptordner, in laufenden Sitzungen nach Neustart (09.11.2026).
   - **Prüftisch:** in der ersten Wachphase des Tages den fälligen Bereich nach Skill
     `prueftisch` an einen Analysten geben (Daniel, 16.10.2026).
   - **Tagesbericht des Vortags:** in der ersten Wachphase des Tages zuerst in einem eigenen Worktree (nie im Hauptordner, er wird nur gelesen; 19.11.2026 schrieb der Lauf dort drei Dateien) `node tools/tageskennzahlen.mjs --anhaengen --lehren=<lehren.md im Hauptordner>` mit `run_in_background`, Ergebnis als PR „chore(kennzahlen)“ (nur der Vortag; der Volllauf kostet ~5000 Abrufe und leert das geteilte Kontingent, 16.11.2026; schreibt `tools/kennzahlen/tage.jsonl` und `daten.js` für die Kennzahlen-Ansicht), dann `daniel-zum-abarbeiten/berichte/JJJJ-MM/tagesbericht-JJJJ-MM-TT.md` schreiben, darin die Zeile aus `node tools/nacht-stillstand.mjs --zeile` (15.11.2026, PR 3932; Einzelheiten `docs/wissen/betrieb.md`, Abschnitt Tageskennzahlen).

   - **Ziele (05.12.2026, Daniel 08:03: „ich sehe seit tagen keinen fortschritt im ziele-kasten“; die Pläne standen 14 Tage still):** in der ersten Wachphase des Tages die Kennzahl jedes Ziels aus `daniel-zum-abarbeiten/ziele/<n>-*/plan.md` messen und mit Datum eintragen (nach Rangfolge, zuletzt: Volle Daten > Autonomie > Fehlerfrei > Schnell live; Messweg `daniel-zum-abarbeiten/berichte/2026-12/ziele-messung-2026-12-05.md`). Jede Aufgabe mit Status `[bald]`, die länger als 3 Tage so steht, in derselben Wachphase vergeben (Bauer/Analyst) oder mit Grund zurückstufen.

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

## Schritt 3 — wann der nächste Weckruf sitzt

**Dynamischer Wecker, nach JEDEM Turn neu gesetzt** (Daniel, 06.10.2026): Solange in der Todo-Liste mindestens ein Eintrag steht, an dem ich selbst arbeiten kann und der nicht schon an einen Subagenten delegiert ist, **pausiere ich nicht**: Der Turn arbeitet weiter, und endet er trotzdem (Kontext, Nachricht von Daniel), steht ein Wecker auf **60 Sekunden**. Gibt es nichts Aktives mehr (alles delegiert, wartet auf Läufe oder auf Daniel), steht er auf **10 Minuten**, um erneut zu prüfen. Anlass: Ein 25-Minuten-Wecker lief nie ab, weil Daniels Nachrichten die Turns füllten und danach kein neuer gestellt wurde — über 50 Minuten ohne eigene Arbeit. Auch ein Turn, der durch eine Nachricht von Daniel ausgelöst wurde, prüft vor dem Ende per `CronList`, ob ein Wecker steht. Die Tabelle unten gilt nur für Wartezeiten auf einen Lauf. Reihenfolge- und Vorgehensfragen entscheidet Claude selbst.

**Antwort an Daniel steht nach dem Wecker, nie davor (Daniel, 24.10.2026 „wo?“):** Der Desktop-Client klappt Text vor dem letzten Werkzeugaufruf weg und zeigt nur, was danach kommt. Also erst `CronCreate`, dann die Antwort als letzter Text.

Der Wecker hat Minutentakt. Gewählt wird nach dem, worauf gewartet wird:

| Lage | Verzögerung |
|---|---|
| Ein Lauf braucht noch ~20 min, danach ist er auszuwerten | ~20 min, passend zum Lauf |
| Nichts läuft, Aufgaben sind da, aber der Kontext ist voll | 1–5 min, nur zum Weiterarbeiten |
| Alles abgearbeitet, nichts läuft, es fehlt eine Idee | 20–30 min, dann neu suchen |
| Warten auf Daniel (🙋) und sonst nichts offen | 30 min |

Der `prompt` ist **immer** derselbe Auftragstext im Wortlaut, samt Endzeit.

**Hängt der nächste Schritt an einem Ereignis** — ein Lauf endet, eine Datei ändert sich —,
gehört ein `Monitor` mit `persistent: true` dazu. Dann weckt das Ereignis, und der Weckruf ist
nur noch die Rückfallebene (20–30 min).
**Monitore filtern (11.10.2026, Token-Messung):** Jede Monitor-Meldung kostet einen vollen Turn der Hauptsitzung (ganzer Kontext aus dem Cache). Nur Endzustände melden (MERGED, neues Prüfer-Urteil, Lauf fertig), nie Statusflattern wie DIRTY/UNKNOWN. Ein Urteil-Monitor sucht `Prüfer-Review[*]* für <Kopf>` — das CI schreibt es fett (Lehre 213, 22.11.2026: ok lag eine Stunde unbemerkt).

**Plätze füllen, aber nur so weit sinnvoll (Daniel, 11.10.2026; Grenze seit 13.11.2026: „lokal max 2“, „nutze cloud sessions statt lokale dann kannst du 5 nutzen“, „nur wenn sinnvoll parallel“):** Die Plätze werden in jeder Wachphase gefüllt — **remote zuerst** (Daniel 13.11.2026 10:30: „lokal max 2 min 0, also wenn nicht nötig muss auch lokal nix laufen“; in einer Wachphase als Routine per `RemoteTrigger`, eine je Auftrag, deaktiviert angelegt und per `run` gestartet, Nachbesserung per `update` + `run` (startet eine neue Sitzung ohne Vorwissen: Auftrag vollständig, mit Zweig und PR; Lehre 214), weil die App dort keine Cloud-Sitzung startet; vorher Kontingent: bereite Code-PRs < 10, Cloud-Sitzungen < 5), lokal höchstens 2 Nicht-Prüfer und nur, was Daniels Rechner braucht, insgesamt bis 5, und nur so viele, wie sich nicht gegenseitig ausbremsen (zwei schwere Läufe nie gleichzeitig lokal; Cloud-Aufträge enden mit Auto-fix; Einzelheiten Skill `delegieren-und-parallelisieren`) —, in fester Reihenfolge: **zuerst Angefangenes** (liegende PRs aus `node tools/liegegut.mjs`, älteste zuerst; dann Vorhaben mit gemergten Teilen, z. B. Empfehlungen 2 von 4), erst danach „In Arbeit“ und „Als Nächstes“ — Ausnahme nur echt Kritisches (Daniel, 24.10.2026: 18 PRs lagen > 2 Tage, weil Neues immer oben einsortiert und zuerst vergeben wurde), ob gerade auf Läufe gewartet wird oder nicht. Prüffrage vor jedem neuen Wecker: Sind weniger Agenten aktiv als erlaubt, obwohl es eigenständige Punkte gibt? **Und nie mehr als erlaubt (Daniel, 11.10.2026 14:11: 8 statt 5):** vor jedem Start UND jeder Nachbesserung per SendMessage zählen — eine wieder aufgenommene Nachbesserung und ein wartender Agent (Polling auf einen Merge) belegen je einen Platz. Ist das Limit erreicht, Nachbesserung in die Warteschlange statt SendMessage.

## Schritt 4 — woher die Arbeit kommt, wenn die Liste leer ist

Der Auftrag lautet „entscheide selbst, was dem Projekt am meisten hilft". Eine leere Liste ist
deshalb **kein** Grund aufzuhören, sondern der Anfang der eigentlichen Arbeit. In dieser
Reihenfolge:

1. **Offene Punkte in `stand.md`**, die auf eine eigene Vorarbeit warten (🟡) — ist die Vorarbeit
   jetzt fertig?
2. **Das Projektziel gegen den Bestand halten.** Die `CLAUDE.md` nennt es; wo klafft die größte
   Lücke, gemessen statt vermutet? So ist am 06.09.2026 die Detektiv-Conan-Lücke gefunden
   worden: 405 deutsche Folgen bei einem Anbieter, im Datensatz kein einziger Weg dorthin.
3. **Dokumentierte Fehlschläge nachmessen.** Was steht als „gescheitert" in `status.md`, und
   gilt der Grund heute noch?
4. **Prüfungen erweitern**, wo eine Regel bisher nur ein Vorsatz ist.
5. **Wissensbestände nachziehen** (`wissen-veraltet-nie`): veraltete Zahlen, erledigte
   Aufgaben, widerlegte Annahmen.

Was dabei entsteht, wird **sofort eingetragen**, nicht nur getan — sonst weiß die nächste
Wachphase nichts davon.

## Was auch im autonomen Modus nicht ohne Rückfrage passiert

Der Modus erweitert den Handlungsspielraum, nicht die Erlaubnisse. Unverändert vorher fragen:

- alles, was **Geld** kostet
- alles, was **nach außen** wirkt (Mails, Veröffentlichungen, fremde Server, Beiträge)
- **schwer Umkehrbares** (Löschungen, Force-Push, Datenverlust)
- das **Umkehren einer getroffenen Entscheidung** — auch einer eigenen, die dokumentiert ist
- **rechtliche Grauzonen** (Abrufe gegen Betreiber, die es untersagen)
- ein **Server**, der einen Port öffnet

Kommt so etwas auf, wird es als 🙋 eingetragen und die Wachphase macht mit etwas anderem
weiter — sie hält nicht an.

## Melden: während der Arbeit still, am Ende belegt

Es gilt weiter „während der Arbeit wird nicht erzählt": Gemeldet wird eine **Erkenntnis** oder
ein **Fehler**, sonst nichts. Eine Wachphase ohne Ergebnis meldet gar nichts und setzt nur den
nächsten Weckruf.

**Am Ende der Endzeit** steht eine Meldung, die zwei Fragen beantwortet: Was ist jetzt anders,
und was soll Daniel damit tun. **Kein Footer** — nie, auch nicht in der Abschlussmeldung (Daniel,
02.10.2026); der Stand steht in `status.md`. Kein Tagebuch der Wachphasen.

## Beenden

Beim Beenden den eigenen Marker `autonomer-modus/<Sitzungs-ID>.txt` löschen (Mod zeigt dann grau). Die Schleife endet, wenn eine dieser Bedingungen eintritt:

- **Die Endzeit ist erreicht** → Abschlussmeldung, dann `CronList` und jeden offenen Wecker per `CronDelete` löschen (danach `CronList` leer).
- **Daniel sagt Stopp** oder gibt einen neuen Auftrag, der den alten ersetzt → Schleife
  beenden, das sagen.
- **Es geht wirklich nicht weiter** — alles Offene hängt an Daniel oder an einem Lauf, der
  erst morgen kommt. Dann wird das gesagt, mit der Liste, und die Schleife endet; sie läuft
  nicht als leere Hülle bis zur Endzeit weiter.

**Abo-Verbrauch (Daniel 04.12.2026, „F172 Regel 40“):** Um 23:30 per `get_usage` den Wochenverbrauch (alle Modelle, %) als Zeile `JJJJ-MM-TT HH:MM · <n> %` in `daniel-zum-abarbeiten/berichte/abo-verbrauch.md` anhängen. Liegt die Woche im Monat nie über 40 %: F-Zeile „kleiner“ (Abo verkleinern?), sonst nur Zeile „behalten“. **Takt (Daniel 13.12.2026):** Die Zeile bekommt die Ausgabe von `node tools/kontingent-takt.mjs <n>` angehängt; über Takt setzt der Dirigent `orchester-sparen` und den Marker `~/.claude/sparmodus.txt` (im Home des Dirigenten), unter Takt löscht er beides. Beim Morgenstart ebenso prüfen (`docs/wissen/cloud-orchester.md`, „Kontingent-Takt“).

Ein neuer Auftrag von Daniel mitten in der Schleife hat **Vorrang**: erst seine Sache, dann
die Schleife fortsetzen. Der Weckruf wird dabei neu gesetzt, sonst endet der Turn mit seiner
Antwort und die Schleife ist tot.

## Die zwei Fehler, gegen die dieser Skill gebaut ist

1. **Der Turn endet ohne Wecker.** Genau das ist am 06.09.2026 passiert: acht Stunden
   Stillstand, obwohl Arbeit dalag. Prüffrage vor dem Absenden **jeder** Antwort im autonomen
   Modus: *Steht ein Weckruf, oder war das gerade das Ende?*
2. **Der Wecker wird gestellt, aber die Endzeit fehlt im Prompt.** Dann wacht die nächste
   Phase ohne Auftrag auf und hält sich für fertig. Die Endzeit gehört in den Text, nicht ins
   Gedächtnis.
