## Alte Adressen, die weiterleiten (25.12.2026)

`pipeline/lib/seiten-umleitungen.ts` schreibt `/t/<alt>/` für zusammengeführte Kennungen (`zuAk`) und für Cartoons, die als Anime geführt werden
(`data/cartoon-umzug.json`; alter Name aus `data/cartoons.json`, abweichende frühere Schreibweisen in `data/cartoon-alte-adressen.json`).
Ziel ist die Titelseite, ohne Titelseite das Panel.

`pipeline/check-tote-links.ts` prüft nach jedem Bau interne Links, Sitemap und Feeds. Am PR und lokal hält jeder Befund an; im Deploy
warnen bis zu 20 einzelne tote Adressen nur, fehlende Sitemap oder Feeds halten immer an (`haeltAn` in `pipeline/lib/tote-links.ts`).
