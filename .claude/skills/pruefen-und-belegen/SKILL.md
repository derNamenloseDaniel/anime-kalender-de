---
name: pruefen-und-belegen
description: "Vor jeder Behauptung (Zahl, Datum, Verfügbarkeit, „funktioniert“) an der Quelle prüfen; ab dem zweiten Fix am selben Symptom messen."
---

# Prüfen und belegen, bevor behauptet wird

## Die Regel

**Nichts wird ausgesprochen, was nicht geprüft ist.** Das gilt für fremde Angaben genauso
wie für die eigenen Ergebnisse — und die eigenen sind die gefährlicheren, weil man ihnen
zutraut, richtig zu sein.

Belegt heißt: an der Stelle nachgesehen, die es wissen muss. Nicht: es klang plausibel, es
stand woanders so, es hat die richtige Größenordnung, der Lauf ist ohne Fehler
durchgelaufen — **und: ein Subagenten-Bericht** (08.10.2026). Er ist Modellausgabe; Zahlen,
Pfade und Diff werden am Original nachgesehen, bevor sie in Code, Daten oder eine Antwort
gehen (Skill `delegieren-und-parallelisieren`).

Wenn eine Prüfung nicht möglich ist, wird **das** gesagt — „ungeprüft", „laut X", „konnte
ich nicht verifizieren". Eine gekennzeichnete Unsicherheit ist brauchbar. Eine ungeprüfte
Behauptung ist es nicht, auch wenn sie zufällig stimmt.

## Wann

Vor jeder Behauptung (Zahl, Datum, Verfügbarkeit, „funktioniert“, Kennung, Link), vor jeder Freigabe und vor jedem Ansatz, der gebaut werden soll. Ab dem zweiten Fix am selben Symptom: messen statt raten.

## Schritte (die sechs Prüfgriffe, Volltext in `faktenfrage-und-pruefgriffe.md`)

1. Zahlen messen und das Messdatum mitschreiben; Zahlen aus früheren Sitzungen sind Verdacht.
2. Stichproben lesen (drei echte Werte), nicht nur zählen.
3. Fremde Angaben an der Primärquelle gegenprüfen; bei Widerspruch zuerst die eigene Seite.
4. Rechtsstand doppelt: `robots.txt` und Nutzungsbedingungen.
5. Unerreichbare Messstelle: Messskript bauen, das Daniel dort ausführt.

## Harte Regeln

- Faktenfragen werden nachgeschlagen, nicht hergeleitet.
- Ein Prüfstand, der nie rot war, beweist nichts; was sichtbar ist, wird angesehen.
- Alter und Abstand werden ausgerechnet, nie gefühlt.
- Bezeichner (Kennungen, Links, Namen) werden kopiert, nie geschrieben; ein Abgleich ist keine Validierung.
- Messen kommt vor dem ersten Versuch; Freigabe nur mit der ganzen Bilanz; bei Wahl eines Ansatzes erst vergleichen, dann bauen.

## Teile

- [faktenfrage-und-pruefgriffe.md](faktenfrage-und-pruefgriffe.md) — Faktenfrage ist keine Denkaufgabe; die sechs Prüfgriffe im Volltext
- [zielgerichtet-messen.md](zielgerichtet-messen.md) — Diagnose per Messskript statt Raten, Wortlaut Daniel 25.08.2026
- [wettlauf-und-berechnete-werte.md](wettlauf-und-berechnete-werte.md) — Wettlauf statt Zustand; berechneter Wert ersetzt kein Hinsehen; Weg für Daniel ebnen
- [warnzeichen-nicht-geprueft.md](warnzeichen-nicht-geprueft.md) — Warnzeichen: „müsste“, Zahl aus dem Gedächtnis, Lauf ohne Fehler als Beleg
- [reale-faelle-11-08-2026.md](reale-faelle-11-08-2026.md) — fünf plausible, falsche Behauptungen mit Prüfergebnis
- [pruefstand-verdaechtig.md](pruefstand-verdaechtig.md) — grüne Prüfung nie rot gesehen; Prüfstand falsch
- [gruen-ist-nicht-richtig-und-selbst-audit.md](gruen-ist-nicht-richtig-und-selbst-audit.md) — Typecheck/Linter/Build prüfen nur, dass der Code läuft; Selbst-Audit
- [alter-ausrechnen.md](alter-ausrechnen.md) — Alter und Abstand rechnen, nie fühlen
- [bezeichner-kopieren-1.md](bezeichner-kopieren-1.md) — Regel ohne Ermessen, Selbsttäuschung, der reale Fall 23.08.2026
- [bezeichner-kopieren-2.md](bezeichner-kopieren-2.md) — zwei Datenpunkte sind kein Muster; echte Bezeichner „verbessern“; Beispiele
- [link-aus-muster-und-abgleich.md](link-aus-muster-und-abgleich.md) — Link aus Muster, Verfahren vor fremder Aussage, Abgleich vs. Validierung
- [schwellen-test-eingabe-werkzeug.md](schwellen-test-eingabe-werkzeug.md) — Schwelle an der ganzen Quelle; Test mit anderer Eingabe; Werkzeug beim Anlegen fahren
- [patch-skript-und-schnellweg-1.md](patch-skript-und-schnellweg-1.md) — Patch-Skript brach ab, Commit fehlte; Schnellweg (Daniel, 25.10.2026)
- [patch-skript-und-schnellweg-2.md](patch-skript-und-schnellweg-2.md) — Funktionen zwischen Eingabe und Ausgabe, vorher rot nachher grün, Bau-Reihenfolge
- [messen-vor-dem-ersten-versuch.md](messen-vor-dem-ersten-versuch.md) — diagnosebasiert statt raten, Wortlaut 26.08.2026
- [bilanz-statt-bestaetigung.md](bilanz-statt-bestaetigung.md) — Freigabe braucht die ganze Rechnung, nicht nur das Erwartete
- [ansatzvergleich.md](ansatzvergleich.md) — Titelzeile-Beispiel, mehrere Ansätze messen, Untergrenze
- [verschobene-anlaesse-und-lehren.md](verschobene-anlaesse-und-lehren.md) — Anlässe aus der Regel, Filter-Einheit, App-Zustand messen, `git log --all`
