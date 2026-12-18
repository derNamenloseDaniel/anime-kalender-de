---
name: delegieren-und-parallelisieren
description: "Vor jeder Planung und Aufteilung von Arbeit: Subagenten (Rechercheur, Bauer, Prüfer), Auftrags- und Berichtsvorlage, was parallel läuft."
---

# Delegieren und parallelisieren: Hauptsitzung = Kommunikator

Daniel, 05.10.2026: Delegieren in Planung und Entscheidung immer berücksichtigen. Ausgebaut am 08.10.2026 (Second-Brain-Punkte 8 und 9): Die Hauptsitzung redet mit Daniel, plant, entscheidet, prüft Berichte nach und committet/pusht (nur sie, nach Prüfung). **Lesen, Suchen, Messen, Bauen, Prüfen machen Subagenten** mit eigenem leerem Kontext, im Hintergrund, unabhängige in **einer** Nachricht gestartet.

## Wann

Vor jeder Planung und Aufteilung von Arbeit, beim Auftragsschreiben, beim Abnehmen eines Berichts, bei jedem Cloud-Auftrag.

## Schritte

1. **Prüffrage:** Welche Teile brauchen mein Urteil, welche sind Arbeit? Arbeit geht raus; „selbst“ gilt nur für kleine Handgriffe und Entscheidungen (auch im autonomen Modus). Vor einem Auftrag zu einem Zweig `gh pr list --head <zweig> --state all` lesen.
2. **Rolle wählen** (Analyst misst, Rechercheur nur Web, Bauer mergt nie, Prüfer = Gegenprobe) und **zerlegen:** parallel nur bei getrennten Dateien, im Zweifel nacheinander.
3. **Auftrag schreiben** nach der schlanken Vorlage: Ziel, Rolle, Risiko/Umfang, Gegenproben, Daniels Wortlaut. Unabhängige Agenten in **einer** Nachricht starten, im Hintergrund.
4. **Bericht abnehmen** (Berichtsvorlage): bei einem Bauer-Bericht **zuerst den Prüfer starten**, Behauptungen am Original nachprüfen (Skill `pruefen-und-belegen`), dann Lieferkette und Auswertung.

## Harte Regeln

- Ein Schreiber je Arbeitsbaum und je geteilter Datei; Subagenten fragen Daniel nie, Rückfragen laufen über mich.
- Höchstens zwei schwere Agenten gleichzeitig (Rechnerlast); lange Befehle immer mit `timeout`.
- Cloud-Aufträge sagen wörtlich „Auto-Merge nie einschalten, du mergst nie“; nach jedem neuen PR einer Cloud-Sitzung `auto_merge` lesen.
- Der Prüfer bekommt den Code, nicht mein Urteil. Hängt ein Auftrag an einem PR, vorher `state == MERGED` prüfen.

## Teile

- [pruefrage-vor-dem-start.md](pruefrage-vor-dem-start.md) — Prüffrage: was selbst, was delegieren; Gegenentwurf, Hook-Auftrag, Mockup, Cloud ohne Daniel-Ordner
- [rollen.md](rollen.md) — Rollentabelle, Timeout-Regel, Browser-Messung, abgebrochene Agenten übernehmen
- [zerlegung-und-auftragskopf.md](zerlegung-und-auftragskopf.md) — parallel oder nacheinander, Cloud-Auflagen, Worktree-Namen, Konflikte; Vorflug vor dem Auftrag
- [auftrag-vollstaendigkeit-und-mutationsbeleg.md](auftrag-vollstaendigkeit-und-mutationsbeleg.md) — Auftrag vollständig vor dem Start; Mutationsbeleg als Fertig-Punkt
- [auftrag-wortlaut-budget-vorrat.md](auftrag-wortlaut-budget-vorrat.md) — Daniels Wortlaut im Auftrag, Anfragebudget, Vorrat-Aufträge gegen main lesen
- [auftrag-vorrat-und-fundstellen.md](auftrag-vorrat-und-fundstellen.md) — Vergabe aus dem Vorrat, Regelabschwächung an Daniel, Schlüssel und Fundstelle
- [bericht-und-nachpruefung.md](bericht-und-nachpruefung.md) — Berichtsvorlage; Pflicht zur Nachprüfung
- [lieferkette-doku-agents-modell.md](lieferkette-doku-agents-modell.md) — Doku thematisch einsortieren, Agents-Anzeige, Modell je Tier
- [lieferkette-sammelzug.md](lieferkette-sammelzug.md) — Sammelzug scharf, erst den Zug durchsuchen
- [lieferkette-nachbesserung.md](lieferkette-nachbesserung.md) — Nachbesserungsauftrag je Auflage, Cloud-Routine, „ändern“ geht vor
- [auswertung-nach-jedem-bericht.md](auswertung-nach-jedem-bericht.md) — Pflichtschritte nach einem Bericht; was sich fast immer lohnt
- [technik-hintergrund-und-agententypen.md](technik-hintergrund-und-agententypen.md) — run_in_background, Fortsetzen oder neu starten, schlanke Agententypen
- [technik-remote-routinen-basisprobe.md](technik-remote-routinen-basisprobe.md) — Remote zuerst, Routinen nur in der Cloud, Basis-Probe in jeden Cloud-Auftrag
- [technik-cloud-abgabe-und-pflichtzeilen.md](technik-cloud-abgabe-und-pflichtzeilen.md) — Vor dem Push in der Cloud, Cloud-Abgabe als Dateien, Pflichtzeilen
- [technik-lokal-untersitzungen-cloud.md](technik-lokal-untersitzungen-cloud.md) — Lokal nur mit Grund, Untersitzungen fragen nur mich, Cloud-Sitzungen
- [kosten-und-schreiberregeln.md](kosten-und-schreiberregeln.md) — Prüfer zuerst, Rechnerlast, ein Schreiber je Datei, Stapel-PR, Konflikt-Auftrag
- [anzeichen-vergessen-1.md](anzeichen-vergessen-1.md) — Warnzeichen: selbst gelesen, seriell geprüft, „das dauert“
- [anzeichen-vergessen-2.md](anzeichen-vergessen-2.md) — ein Wächter-Test läuft einmal; Stufe 5 nennt beide Orte
- [anzeichen-vergessen-3.md](anzeichen-vergessen-3.md) — Punkt noch offen?, Folgemeldungen, was die Cloud nicht kann
- [auftragsvorlage-anlaesse.md](auftragsvorlage-anlaesse.md) — alte Auftragsvorlage mit Anlässen (Archiv, bis 20.10.2026), nur zum Nachlesen
