# Zustand des Ziele-Kastens anzeigen

## Wann
Vor jeder Antwort zu „warum ist Ziel X grau/rot“ oder bevor ein Plan geändert wird. Ersetzt das Lesen von Mod-Code und Plänen.

## Vorher
Nichts. Für frische PR-Daten zuerst [farben-auffrischen.md](farben-auffrischen.md).

## Befehle
```bash
cd C:/code/ai/anime-kalender-de && npx tsx tools/ziele-farben.mts
```
Für einen Worktree die Wurzel mitgeben: `npx tsx tools/ziele-farben.mts C:/code/_worktrees/anime-kalender-de/<thema>`.

## Erwartet
Je Ziel eine Zeile: `<ordner> → {"zuletzt":…,"aktiv":…,"status":…} | Kennzahl: …`. `status` ist die Farbe, `aktiv` der Grund für grün, `zuletzt` der letzte Merge.

## Fallen
- Das Werkzeug ruft die Funktionen des Mods (`zielZustand`, `leseZielPlan`) auf; ändert sich deren Signatur, bricht es — dann hier und in `tools/ziele-farben.mts` nachziehen.
- Liest `stand.md` aus der genannten Wurzel; im Worktree ist die oft veraltet (nicht im öffentlichen Repo).

## Belegt
14.12.2026.
