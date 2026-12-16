# Grün ist nicht richtig; das Selbst-Audit prüft sich nicht selbst

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Oberflächenänderungen und bei Audits der eigenen Arbeit.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

### Grün ist nicht richtig — was sichtbar ist, wird angesehen

Typecheck, Linter und Build prüfen, ob der Code **läuft**. Keiner von ihnen sieht ein Bild.
Eine Oberflächenänderung, die alle drei besteht, kann trotzdem kaputt aussehen — und tut es
regelmäßig, weil genau die Fehler übrig bleiben, die keine Ausnahme werfen: Überdeckung,
Abstand, Umbruch, Kontrast, abgeschnittener Text.

Real am 24.08.2026 (anime-kalender.de): Nach einem Umbau des Detail-Panels lag das
Hintergrundbild über dem ersten Inhaltsblock und schnitt ihm die obere Kante ab. Sechs
Commits, jeder mit grüner Kette. Gemeldet hat es Daniel, mit Bildschirmabzug, mit dem Satz:
**„in zukunft bitte selbst sowas mitbekommen und automatisch fixen"** — und mit der Frage, ob
ich es überhaupt bemerkt hätte. Hatte ich nicht.

**Also: Wer etwas Sichtbares ändert, sieht es sich an, bevor er es abgibt.** Nicht als
Zusatzschritt für den Zweifelsfall, sondern als Teil der Fertigstellung — genauso
selbstverständlich wie der Build.

Womit, in dieser Reihenfolge:

- **Gemessene Geometrie schlägt den Blick.** `getBoundingClientRect`, `elementFromPoint`,
  `getComputedStyle` sagen, *warum* etwas verrutscht ist; ein Bild sagt nur *dass*. Bei einer
  Überdeckung ist die Frage „welches Element liegt an dieser Stelle oben", und die beantwortet
  eine Zeile JavaScript eindeutig.
- **Ein Bildschirmabzug für den Gesamteindruck.** Er fängt, was keine Messung erfragt, weil
  man nicht danach gesucht hat.
- **Kein Server ohne Zustimmung** — die Regel gilt weiter. Ist die Änderung schon
  veröffentlicht, wird an der laufenden Seite gemessen; sonst wird gefragt.

Faustregel: **Ein Bereich, den ich verschoben, umgebaut oder neu positioniert habe, ist erst
fertig, wenn ich ihn gesehen habe.** Bei reinem Text, Daten oder Werkzeugen gilt das nicht —
dort ist die Prüfkette die Prüfung.

## Das Selbst-Audit prüft sich selbst nicht

Eine Behauptung, die einen selbst belastet, klingt nicht wie eine Behauptung, sondern wie
Ehrlichkeit — und rutscht deshalb ungeprüft durch. Genau dort ist die Trefferquote am
schlechtesten, weil Selbstkritik keinen Widerspruch provoziert: Niemand hakt nach, wenn man
sich selbst einen Fehler zuschreibt.

Real am 12.08.2026: Beim Durchgehen der eigenen Regeltreue am Sitzungsende standen drei
Verstöße im Bericht. Nach dem Nachsehen war **keiner** davon echt.

| gemeldeter „Verstoß" | Was ein Blick ergab |
|---|---|
| „Fehldatierungen: 30.07. statt heute" | `git log --date=short`: Die Commits tragen real den 30.07. — die Sitzung war eine fortgesetzte, mehrere Tage alt. Die Datumsangaben im Code waren korrekt |
| „Commit liegt nur lokal, Auto-Push verletzt" | `git status -sb`: `main...origin/main`, kein `ahead`. Es war alles gepusht |
| „Heute ist der 08.08.2026" | `date`: **12.08.2026**. Das Datum stammte aus den Datumsangaben IM gerade gelesenen Dokument, nicht von der Uhr |

Drei Griffe hätten alle drei verhindert, zusammen unter zehn Sekunden:

- **Das Datum kommt von der Systemuhr, nie aus dem gelesenen Text.**
  `date +"%d.%m.%Y %H:%M"`. Ein Dokument voller „User-Regel 08.08.2026" verschiebt das
  Gefühl für „heute" unbemerkt dorthin — besonders in einer fortgesetzten Sitzung, deren
  Verlauf selbst schon Tage alt ist.
- **Vor jedem „nicht gepusht / nicht committet / nicht gebaut" den Befehl ausführen, der es
  weiß.** Der Zustand ist eine Sekunde entfernt; die Behauptung darüber ist wertlos.
- **Ein Bericht über eigene Fehler ist ein Bericht wie jeder andere.** Dieselbe
  Prüfschwelle, dieselben Belege. Ein erfundener Verstoß kostet den Leser dieselbe Zeit wie
  eine erfundene Zahl — und beschädigt zusätzlich die echten Befunde derselben Liste, weil
  danach keiner mehr trägt.

**Verwandte Falle in derselben Lage:** Wird ein Regelwerk „neu eingelesen", muss vorher
feststehen, ob die gelesene Datei überhaupt noch die gültige ist. Am 12.08.2026 wurde ein
abgelöstes Boot-File gelesen und dessen überholte Fassung einer Regel gegen die aktuelle
gestellt — der „Widerspruch" war nur das Alter der Quelle.

---
