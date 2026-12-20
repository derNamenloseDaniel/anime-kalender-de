# Zum Ende kommen (Daniel, 18.10.2026) — Modi, was nicht mehr beginnt, Schnitt Schritte 1–3

Teil 1 von 4 des Skills `zum-ende-kommen`; Einstieg: [SKILL.md](SKILL.md).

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
3. **Lagebuch `.claude/dirigent/lage.md` und `stand.md` nachführen** (Skill `daniel-dateien-pflegen`; lage.md höchstens 5 KB, nur aktuelle Lage, Älteres ins Monatsarchiv `lage-archiv-JJJJ-MM.md`; eine Protokollzeile höchstens 300 Zeichen): In-Arbeit-Kopf mit Uhrzeit und „Ende“, jede laufende Sache mit ihrem nächsten Schritt, Auflagen offener Runden, Termine als 📅-Zeile. Lehren aus den letzten Berichten verankern (bauer.md, pruefer.md, Skills).
