## Belegstärke vorher/nachher ohne Bau (30.10.2026)

`node tools/belegstaerke-vergleich.mjs [alt] [neu]` (Standard origin/main gegen HEAD) liest `dubConfidence` aus `public/data/titles.json` beider Git-Stände und druckt die Summen je Stufe plus je geändertem Titel „Kennung (Name): alt → neu“; für Beleg-PRs, wo ein Vollbau lokal am fehlenden Cache scheitert.
