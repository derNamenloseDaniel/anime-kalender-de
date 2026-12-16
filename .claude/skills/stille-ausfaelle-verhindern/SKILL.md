---
name: stille-ausfaelle-verhindern
description: "Bei Code, der Daten verwirft, überspringt oder bedingt übernimmt (Filter, Zuordnung, Import, Riegel): jeden Verwerfungspfad zählen, benennen und melden."
---

# Stille Ausfälle verhindern

**Wann:** Bei Code, der Daten verwirft, überspringt oder bedingt übernimmt (Filter, Zuordnung, Import, Riegel).

**Kern:** Jeden Verwerfungspfad zählen, benennen und melden; drei Stufen je nach Gewicht (Teil 1).

**Harte Regeln:**
- Ein Verwerfen ohne Zähler und Meldung ist ein stiller Ausfall.
- Eine leere Antwort ist ein Ausfall, eine leere Eingabe kein Erfolg (Teil 2).
- Beim Ändern eines Riegels und beim Liefern gelten die Zusatzregeln in Teil 1; Wächter vergleichen Quelle gegen Ausgabe Ende zu Ende (Teil 2).

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-anlass-regel-stufen.md](teil-1-anlass-regel-stufen.md) — Anlass, Regel, drei Stufen je nach Gewicht, „Was nicht zählt“, Ändern eines Riegels, Liefern, Zählprobe musterlesender Wächter; lesen vor jedem Filter, Import oder Riegel.
- [teil-2-waechter-und-leere-antworten.md](teil-2-waechter-und-leere-antworten.md) — Ende-zu-Ende-Wächter (Quelle gegen Ausgabe), „Leere Antwort ist ein Ausfall“, „Leere Eingabe ist kein Erfolg“, Verwandte Regeln, „Titel wegen Weg verworfen“; lesen beim Bau eines Wächters.
