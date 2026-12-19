## 2. Kernbefund in einem Satz

Die Seite behauptet an mehreren Stellen mehr, als die eigenen Daten belegen („2.783 Anime mit *belegter* Synchro" bei nur 1.606 belegten),
und die Bauprüfung merkt es nicht, weil sie nur bekannte Fehlerarten prüft. Größte Lücke: `pipeline/lib/pruefung.ts` kennt keine
**Invarianten** (eindeutige Slugs, Titel vorhanden, eindeutige Folgennummern, Datum monoton, Zahlen in `meta.json`). Einzelheiten B-01…B-13 im Befund.
