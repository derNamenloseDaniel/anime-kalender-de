# Befehle, die Daniel ausführen soll — § 4–5 Ein Block, Browser-Konsole, Läufe mit Dateien, Abschlussprüfung

Teil 2 von 3 des Skills `befehle-fuer-daniel`; Einstieg: [SKILL.md](SKILL.md).

## 4 · Ein Block, eine abgeschlossene Handlung

Der Block ist eine Handlungsaufforderung, und der Knopf daneben führt ihn als
Ganzes aus. Was zusammengehört, gehört also zusammen in einen Block; was
getrennt entschieden werden soll, in zwei.

Unverändert gilt die Regel aus `.claude/baum/kommunikation/texte-und-links.md`: **Nur hinein, was
Daniel wirklich ausführen soll.** Befehle, die ich selbst schon ausgeführt habe,
Prüfketten, Belege für funktionierende Arbeit — die gehören in einen Satz, nicht
in einen Block mit Knopf.

Dazu: **Sag vor dem Block, was er bewirkt und was er voraussetzt.** Eine
Migration, die vor einem Deploy laufen muss, ist ohne diesen Satz eine Falle.

**Und der Satz gehört zu jeder Wiederholung, nicht nur zum ersten Mal.** Am
20.09.2026 stand ein Messskript zweimal im Chat: beim ersten Mal mit Begründung,
beim zweiten Mal nackt, als Erinnerung an einen offenen Punkt. Daniels Reaktion:
„warum postest du messskript? soll ich es ausführen oder warum?" Ein Block ohne
Satz sieht aus wie ein Zwischenstand meiner eigenen Arbeit — die Aufforderung
geht dabei verloren. Wer einen Befehl erneut zeigt, schreibt den Zweck erneut
dazu; wer nur erinnern will, nimmt eine Zeile in `stand.md` statt eines Blocks.

**Ein Block läuft beim Einfügen unverändert (17.10.2026).** Keine Platzhalter wie `<Token aus …>`: Bash liest
`<` als Umleitung und scheitert („No such file or directory“). Geheime Werte fragt der Block selbst verdeckt ab
(`read -rsp "Token: " X && export X && …`), mehrere Schritte stehen in einer Zeile mit `&&`, damit ein Fehler
die Folgeschritte anhält.

---

## 4b · Browser-Konsole: das Ergebnis gehört in die Zwischenablage

**Jeder Einzeiler für die Web-Konsole endet mit `copy(…)`.** Daniel am 23.08.2026: „wann immer
du console commands für mich zum in die web console pasten gibst, mach das es automatisch das
erwartete ergebnis in die zwischenablage packt."

Der Anlass war eine Diagnose auf einer Amazon-Seite: Die Ausgabe stand in der Konsole, und er
musste sie von Hand markieren und kopieren — bei einer Zeile lästig, bei einer Liste von
Folgennummern eine Zumutung.

`copy()` ist eine Funktion der Entwicklerwerkzeuge selbst (Chrome, Edge, Firefox), nicht des
Seitenskripts. Sie legt ihr Argument als Text in die Zwischenablage.

```javascript
const h=document.documentElement.innerHTML;copy(`audioTracks: ${(h.match(/"audioTracks"/g)||[]).length} | Folgen: ${[...h.matchAll(/"episodeNumber":(\d+)/g)].map(m=>m[1]).join(',')}`)
```

Drei Punkte, die dabei zählen:

- **Ein `copy()` je Befehl**, ganz am Ende. Zwei Aufrufe überschreiben einander, und was zuerst
  kam, ist weg.
- **`copy()` gibt `undefined` zurück** — die Konsole zeigt also nichts Sinnvolles an. Das ist
  kein Fehler, aber es gehört dazugesagt, sonst sieht es nach einem Fehlschlag aus.
- **Objekte als Text übergeben.** `copy(obj)` legt JSON ab, was oft unlesbar ist; besser eine
  Zeichenkette bauen, die man direkt einfügen kann.

Braucht die Antwort mehrere Werte, kommen sie in **eine** Zeichenkette — nicht in mehrere
Aufrufe.

## 4c · Läufe, die Dateien schreiben, nie im Hauptordner (13.11.2026)

Ein Befehl, der Repo-Dateien schreibt (`npm run data:…`, Generatoren), läuft für Daniel in einem
eigenen Worktree mit eigenem Zweig, `node_modules` per Junction (nie `mklink` von Hand), in einer Zeile:

```bash
W=C:/code/_worktrees/anime-kalender-de/e66-lauf && git -C C:/code/ai/anime-kalender-de fetch -q origin && git -C C:/code/ai/anime-kalender-de worktree add -b lauf/e66 "$W" origin/main && bash C:/code/ai/__assets/tools/worktree-junction.sh "$W" && npm --prefix "$W" run data:cr-einzelwerke
```

Das Ergebnis übernehme ich aus dem Worktree (Commit, PR) und entferne ihn danach selbst
(`git worktree remove --force`, `git branch -D`); Daniel räumt nichts auf. Anlass: E66 lief
`data:cr-einzelwerke` und `data:cr-filmbloecke` im Hauptordner. Danach brach dort `git pull --ff-only` an drei geänderten
Dateien ab, und das Zurücksetzen wurde ein eigener Handgriff (E68), den mir die Hauptordner-Sperre verbietet.

## 5 · Abschlussprüfung

> **Öffne ein Fenster im Benutzerordner, füge den Block ein — läuft er?**

Wenn die Antwort „nur wenn er vorher woanders hingewechselt ist" lautet oder ein
Rückwärtsschrägstrich im Pfad steht, ist der Block falsch.
