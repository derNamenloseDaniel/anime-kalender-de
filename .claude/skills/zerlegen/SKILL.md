---
name: zerlegen
description: "Wenn check:umfang rot ist, Neues in eine Funktion über 80 oder Datei über 800 Zeilen soll oder ein Umbau ohne Verhaltensänderung ansteht: Funktion, Komponente oder Datei sicher zerlegen."
---

# Zerlegen ohne Verhaltensänderung

**Wann:** Wenn `check:umfang` rot ist, Neues in eine Funktion über 80 oder Datei über 800 Zeilen soll, oder ein Umbau ohne Verhaltensänderung ansteht.

**Schritte:**
1. Stelle wählen: `node tools/umfang-pruefen.mjs --liste` zeigt die größten Funktionen und Dateien (Teil 1).
2. Schnittstelle ansehen (Teil 1).
3. Herauslösen mit dem Werkzeug, nicht von Hand (Teile 2–3).
4. Beweisen, dass das Ergebnis dasselbe tut wie vorher (Teil 3).

**Harte Regeln:**
- Umbau und Verhaltensänderung stehen nie im selben Commit.
- Ziel sind kleinere Einheiten mit sichtbaren Ein- und Ausgaben und ein beweisbar gleiches Verhalten.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-stelle-und-schnittstelle.md](teil-1-stelle-und-schnittstelle.md) — Ziel, 1. Stelle wählen (`tools/umfang-pruefen.mjs --liste`), 2. Schnittstelle ansehen; lesen am Anfang jedes Umbaus.
- [teil-2-herausloesen-1.md](teil-2-herausloesen-1.md) — 3. Herauslösen mit dem Werkzeug, nicht von Hand, erster Teil; lesen beim Herauslösen.
- [teil-3-herausloesen-2-und-beweis.md](teil-3-herausloesen-2-und-beweis.md) — 3. Herauslösen, zweiter Teil, und 4. Beweisen; lesen beim Herauslösen und vor dem Commit.
