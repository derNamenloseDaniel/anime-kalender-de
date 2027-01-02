---
name: zum-ende-kommen
description: "„zum ende kommen“, „feierabend“, „ende“, „Schluss für heute“."
---

# Zum Ende kommen (Daniel, 18.10.2026)

**Wann:** „ende“, „zum ende kommen“, „feierabend“, „Schluss für heute“, „nichts neues mehr“ (sanft, Standard), „sofort“, „hart“, „PC geht aus“ (hart), „ende 23 uhr“ (geplant).

**Kern:**
- Nichts Neues beginnen; Wecker stoppen (`CronList`, `CronDelete` bis leer; nie `ScheduleWakeup`).
- Sanft: Angefangenes läuft zu Ende, auch Agenten; Daniel bekommt sofort den Bericht, was noch läuft und wie lange voraussichtlich (Teil 4).
- Schnitt in sieben Schritten: 1–3 Bestand, Hintergrundbefehle, `stand.md` und Lagebuch (Teil 1); 4 Übergabe ans Nacht-Orchester (Teil 2); 5 Memory `project-uebergabe.md`, 6 Ende-Bericht, 7 Antwort (Teil 3).
- Hart: lokal läuft nichts weiter, Agenten halten an sauberem Punkt an.

**Harte Regeln:**
- Die Übergabe ans Nacht-Orchester (Issue 4420, Label `orchester-aktiv`) ist in beiden Modi Pflicht, nie überspringen; privates Repo zuerst hochladen (`sync.mjs hoch`).
- Als letzter Werkzeugaufruf vor der Antwort läuft `ende-bericht.mjs` (Schritt 6); jede ✗-Zeile im selben Zug erledigen, außer sie gehört bei sanft zu einer gemeldeten laufenden Arbeit.
- Antwort: kurz, sanft mit der Liste des Laufenden, mit Link zum Orchester-Kommentar und Uhrzeit, ab der die App ohne Warnung zu kann; kein Footer.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-modi-und-schnitt-1-3.md](teil-1-modi-und-schnitt-1-3.md) — Einleitung mit beiden Modi (sanft/hart), „Was ab jetzt nicht mehr passiert“, „Was trotzdem zu Ende gebracht wird“ und Schnitt Schritte 1–3 (Bestand, Hintergrundbefehle, Lagebuch/stand.md); zuerst lesen, sobald „ende“ fällt.
- [teil-2-schnitt-4-uebergabe.md](teil-2-schnitt-4-uebergabe.md) — Schnitt Schritt 4 komplett: Übergabe ans Nacht-Orchester (Issue 4420, Label, Kommentarform A/B/C, 60-PR-Grenze); lesen vor jedem Kommentar an 4420 und bei jeder Übergabe.
- [teil-3-schnitt-5-7-bericht.md](teil-3-schnitt-5-7-bericht.md) — Schnitt Schritte 5–7 komplett: Übergabe-Memory (5), Ende-Bericht mit Warnung beim Schließen der App (6), Antwort an Daniel (7); lesen vor der Abschlussantwort.
- [teil-4-danach-und-geplant.md](teil-4-danach-und-geplant.md) — „Bericht beim sanften Ende“ (was läuft noch, wie lange), „Danach, bis alles still ist“ und „Geplantes Ende“ (ende-um.txt, „ende 23 uhr“); lesen bei jedem sanften Ende, bei nachlaufenden Berichten und bei geplantem Ende.
