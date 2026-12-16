# Schritt 1: Wecker stellen, sofort

*Teil des Skills `autonomer-modus` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: als allererster Handgriff beim Start des autonomen Modus.*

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
