## Alte Adressen, die weiterleiten (25.12.2026)

`pipeline/lib/seiten-umleitungen.ts` schreibt `/t/<alt>/` für zusammengeführte Kennungen (`zuAk`) und für Cartoons, die als Anime geführt werden
(`data/cartoon-umzug.json`; alter Name aus `data/cartoons.json`, abweichende frühere Schreibweisen in `data/cartoon-alte-adressen.json`).
Ziel ist die Titelseite, ohne Titelseite das Panel.

`pipeline/check-tote-links.ts` prüft nach jedem Bau interne Links, Sitemap und Feeds. Am PR und lokal hält jeder Befund an; im Deploy
warnen bis zu 20 einzelne tote Adressen nur, fehlende Sitemap oder Feeds halten immer an (`haeltAn` in `pipeline/lib/tote-links.ts`).

**Ohne Handeintrag (02.01.2027).** In acht Wochen verschwanden 50 Titelseiten ohne Weiterleitung (gemessen an 186 Ständen von `public/data` auf
main, live alle 404). Seitdem schreibt der Bau beide Gedächtnisse selbst:

- `data/cartoon-umzug.json` (`pipeline/bau/umzug.ts`): Doppel aus `ohneDoppelteSerie` und `ohneDoppelteAnkuendigung`, von TMDB neu angelegte
  Serien (gleicher Name, gleiches Jahr, genau ein Treffer) und Filme, die als Anime geführt werden. Nur was ausgeliefert war. Einmal
  zusammengelegt bleibt zusammengelegt: War es falsch, das Paar von Hand streichen.
- `data/alte-seiten.json` (`pipeline/lib/alte-seiten.ts`): jede verlassene Adresse (umbenannt, Film verliert seine Seite, Anime jetzt ohne
  Synchro). Der Seitenbau leitet sie zum Titel von heute; ist der nicht im Bestand, bleibt `public/404.html` (Startseite), so gewollt.
- Wache: `pipeline/lib/bestand-seiten.ts` meldet in der Bestands-Historie jede Titelseite, die ohne Weiterleitung und ohne bekannten Grund
  fehlt. Sie hält den Bau nicht an.
