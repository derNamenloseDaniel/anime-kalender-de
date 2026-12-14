# Token sparen (verbindliche Praxis, Daniel 13.12.2026)

Gilt für die Hauptsitzung und alle Agenten. Leitgedanke: das Nötigste immer laden, alles andere nur bei Bedarf; jeder Werkzeugaufruf liest den ganzen Kontext neu, jede feste Zeile kostet bei jedem Aufruf.

## Was fest geladen wird, bleibt klein

- Wurzel ≤ 4000 Zeichen, Agentenkerne (`.claude/agents/*.md`) ≤ 6000, Blatt ≤ 3000, Index ≤ 1500, Skill-`description:` ≤ 200 Zeichen mit dem Auslöser zuerst, ohne Begründung (`node tools/wissensbaum-pruefen.mjs`).
- Neue Regel ins Blatt, im Kern höchstens ein Kurzpunkt; neues Blatt braucht eine „Blätter:“-Zeile mit Auslöser oder eine Indexzeile.

## Lesen

- Erst `grep -n "^## " <datei>`, dann nur den Abschnitt (Read mit offset/limit, `sed -n 'a,bp'`); nie eine ganze große Datei.
- Logs nur gefiltert: `grep` auf Fehlerzeilen, `tail`; Ausgaben mit `head` oder `cut -c1-200` kappen. Zählen per Skript statt Daten lesen.
- Nicht erneut lesen, was im Kontext steht; nach einem Edit nicht zur Kontrolle neu lesen (Edit meldet Fehler selbst).

## Aufrufe bündeln

- Unabhängige Abfragen in einem Aufruf (parallele Werkzeugaufrufe oder ein Shell-Aufruf mit `&&`/`;`); abhängige nacheinander.

## Lesearbeit auslagern

- Lesearbeit mit großem Ergebnis (Logs, viele Dateien, Webseiten) an einen Subagenten; zurück kommt nur das Ergebnis, nicht die Fundstücke.
- Modell nach Aufgabe: Haiku für Nachsehen und Zählen, Sonnet sonst, Opus nur für Sorgfaltsfälle (Mutationsprobe, schwere Prüfung, Entscheidungen mit Außenwirkung).

## Aufträge an Subagenten und Cloud-Bauer

- Nur die nötigen Blätter nennen (Pfad plus Anlass), keine Regeln abschreiben; die Wurzel lädt der Agent selbst.
- Ein Auftrag, ein Ergebnis in einer Form (Ergebnis / Beleg / Offen, höchstens zehn Zeilen).
- Kontingent-Takt beachten: Memory/Regel F178 (das Werkzeug dazu liegt außerhalb dieses Klons; nicht belegt, ob es hier existiert).

## Warten und Wecker

- Monitore und Wecker nur auf Endzustände (Lauf fertig, PR gemergt), nicht auf Zwischenstände.
- Wachphasen ohne Anlass seltener; wartet der Agent, dann in Stücken ≤ 170 s (Cache verfällt nach 5 min) oder ein Wecker mit langem Abstand statt einer Schleife.
