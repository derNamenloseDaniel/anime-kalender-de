# Wecker stellen

## Wann
Vor jedem Turn-Ende im autonomen Modus, auch nach einer Antwort an Daniel.

## Vorher
- `CronCreate`, `CronList`, `CronDelete` per `ToolSearch` laden (`select:CronCreate,CronList,CronDelete`).
- `CronList`: steht schon ein offener Wecker, ersetzen (`CronDelete`), nie zwei.
- Ortszeit aus `date +%H:%M`, nicht schätzen.

## Befehle
```
CronCreate({ cron: "<M> <H> <Tag> <Monat> *", recurring: false,
  prompt: "Wachphase autonomer Modus (Wecker = einmaliger CronCreate, nie ScheduleWakeup): <Auftrag im Wortlaut> — autonomer Modus bis <HH:MM>" })
```
Abstand: 60 s, wenn ich selbst weiterarbeiten kann; 10 min, wenn alles delegiert ist oder auf Läufe wartet.

## Erwartet
Rückgabe mit Job-Kennung; `CronList` zeigt genau einen Eintrag.

## Fallen
- Nie `ScheduleWakeup`: die App zählt die Sitzung danach weiter als „arbeitet noch“.
- Minute 0 und 30 meiden (der Planer zieht sie vor).
- Der Prompt muss die Endzeit im Klartext tragen; er kommt wörtlich zurück.
- Die Antwort an Daniel steht nach dem `CronCreate`, sonst klappt der Client sie weg.
- Ende (23:30 oder „ende“): Marker `~/.claude/autonomer-modus/<Sitzungs-ID>.txt` löschen und `CronDelete`.

## Belegt
14.12.2026 (jede Wachphase des Tages).
