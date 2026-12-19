## Rollbare Reihen auf dem Handy: `sr-only` braucht einen positionierten Vorfahren (08.10.2026)

Die Datenbank-Schalter rollen auf dem Handy seitlich (`overflow-x-auto`, Pillen `shrink-0 whitespace-nowrap`). Beim ersten Bau standen
Navigation und Filterleiste außerhalb des Bildes: Das `sr-only`-Checkbox-Input des Schalters ist `position: absolute`, und ohne
positionierten Vorfahren liegt es relativ zur Seite — bei der dritten Pille also bei x ≈ 580 px, außerhalb des rollbaren Kastens. Die
Seite bekam damit einen Überlauf von 594 px, und Chrome legt den Handy-Viewport (`isMobile`) dann so breit an (`innerWidth` 594 statt
390). `contain: inline-size`, `min-width: 0` und `overflow-x: hidden` ändern daran nichts; die Pille `relative` setzen schon.
Messen: `document.documentElement.scrollWidth` gegen `innerWidth` im festen 390-px-Fenster — `tools/ansicht-bild.mjs --handy` sieht es ebenfalls.
Gleiches gilt für jedes absolut positionierte Kind (Blase, Marke) in einer rollenden Reihe.
