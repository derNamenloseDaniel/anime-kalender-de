# Zerlegen ohne Verhaltensänderung — Stelle wählen, Schnittstelle ansehen

Teil 1 von 3 des Skills `zerlegen`; Einstieg: [SKILL.md](SKILL.md).

# Zerlegen ohne Verhaltensänderung

Ziel: kleinere Einheiten mit sichtbaren Ein- und Ausgaben — und ein Ergebnis, das beweisbar
dasselbe tut wie vorher. Umbau und Verhaltensänderung stehen nie im selben Commit.

## 1. Stelle wählen

- `node tools/umfang-pruefen.mjs --liste` zeigt die größten Funktionen und Dateien.
- Nahtstellen: Abschnittsmarken (`// --- … ---`), `**fette**` Blockkommentare, eigenständige
  `{ … }`-Blöcke, `if`-Zweige, die mit `return` enden, große JSX-Kinder.
- Von hinten nach vorn arbeiten — dann verschieben sich die Zeilen davor nicht. Nach jedem
  Schritt die Zeilen neu bestimmen (das Werkzeug fügt oben einen Import ein).

## 2. Schnittstelle ansehen

```bash
node tools/abschnitt-schnittstelle.mjs <datei> <von> <bis>   # ein / ändert / aus
```
