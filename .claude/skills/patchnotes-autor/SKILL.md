---
name: patchnotes-autor
description: "Patch Notes („Neu auf der Webseite“) schreiben: vor jeder neuen oder geänderten Datei in data/patchnotes/. Eigene Zeile oder Thema, Schreibregeln, Vorrat."
---

# Patch-Notes-Autor: die Stimme der Webseite

**Wann:** vor jeder neuen oder geänderten Datei in `data/patchnotes/`. Der Eintrag ist mit dem PR fertig: Seit dem 26.12.2026 liest ihn danach niemand mehr gegen (Daniel: „mach ab jetzt die patch notes ordentlicher, sodass sie direkt schön, übersichtlich, kurz und aussagekräftig sind“).

**Schritte:**
1. Eigene Zeile oder Thema? Eine kleine Berichtigung an einzelnen Titeln bekommt `thema`, der Dialog fasst sie je Tag zusammen (Teil 2).
2. Eigene Zeile: Nutzen in höchstens 8 Wörtern, `untertitel` mit einem Beispiel in höchstens 10 (Teil 3).
3. Die Einträge desselben Tages lesen: Sagt einer schon dasselbe, dort ergänzen statt daneben schreiben.
4. `npx tsx pipeline/check-patchnotes.ts` fahren.

**Harte Regeln (Teil 3):**
- Nutzen zuerst, Maßnahme nie; Titel = `titleDe` wörtlich.
- Deutsch, Du-Form, keine Fachwörter aus dem Code; nichts versprechen, was nicht live ist; Unsicheres bleibt gekennzeichnet.
- Ein Eintrag, ein Thema: kein „Dazu …“, kein Satzpunkt am Ende.
- „Patch Notes: keine – <Grund>“ nur, wenn Besucher nichts davon sehen. Nichts über Erweiterung oder Worker (die sieht nur Daniel).

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-einleitung.md](teil-1-einleitung.md) — Zielgruppe und Pflichtlektüre; kurz, zu Beginn lesen.
- [teil-2-thema-datei-vorrat.md](teil-2-thema-datei-vorrat.md) — eigene Zeile oder `thema`, Themenliste, Felder der Datei, Datum, Vorrat; lesen vor jeder neuen Datei.
- [teil-3-regeln.md](teil-3-regeln.md) — Einordnung der Art, Hervorheben, Schreibregeln, Selbstprüfung; lesen beim Schreiben.
- [teil-4-erfahrungen.md](teil-4-erfahrungen.md) — Fehlerfälle und Lehren bis Dezember 2026; lesen bei Auffälligkeiten.
