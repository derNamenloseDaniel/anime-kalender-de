# Fall 3 (17.12.2026): Regex linear gemacht, aber mit Lookbehind im Web-Bündel

Teil des Skills [performance-zuerst](SKILL.md). Lesen bei jedem Regex-Umbau in `web/src` oder `shared/`.

## Befund

Regex-Bestand in `shared/` und `web/src` mit `(?<!\s)` linear gemacht (gleiche Treffer belegt, 50 000 Leerzeichen > 1 s → < 2 ms). Prüfer-Befund an PR 7135: Lookbehind war im Web-Bündel neu, `vite.config.ts` setzt kein `build.target` (Vite-Standard Safari 14), iOS Safari vor 16.4 scheitert schon beim Parsen, also die ganze Seite.

## Fix

`(^|\S)\s*…` mit `$1` in der Ersetzung statt `(?<!\s)\s*…`; wo ein globaler Ausdruck Leerraum-Läufe abläuft, den Leerraum vorher zusammenfassen.

## Lehre

Ein Umbau für Tempo darf keine Syntax über der Zielgrenze des Baus einführen. In `web/src` und in `shared/`, was `web/src` importiert, kein Lookbehind (`(?<`) und keine andere neuere Syntax, ohne `build.target` und Zielbrowser zu prüfen; in `extension/` (Chrome) ist Lookbehind üblich. Vor dem Umbau mit `grep -rn "(?<" web/src shared` nachsehen, ob es dort schon steht.
