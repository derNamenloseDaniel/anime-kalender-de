# Stille Ausfälle verhindern — Ende-zu-Ende-Wächter, leere Antwort, leere Eingabe, Verwandtes

Teil 2 von 2 des Skills `stille-ausfaelle-verhindern`; Einstieg: [SKILL.md](SKILL.md).

## Ende-zu-Ende-Wächter: Quelle gegen Ausgabe (25.10.2026)

Eine Verwerfungsliste mit Zähler genügt nicht, wenn sie normal hoch ist: `termine-ausgelassen.json` zählte 221 verworfene Crunchyroll-Serien, niemand las sie, und drei deutsche Synchros fehlten im Kalender, bis Daniel sie fand. Für jede Quelle, deren Einträge auf der Seite erscheinen sollen, gehört ein Wächter dazu, der die frischen Quelleinträge (z. B. neue deutsche Folgen der letzten 14 Tage) gegen die Ausgabe hält und jeden fehlenden Eintrag namentlich meldet. Ein altes Nein braucht außerdem ein Ablaufdatum, sonst schlägt es jeden neueren Befund.

## Leere Antwort ist ein Ausfall (04.11.2026)

Ein Abruf einer fremden Liste, die nie leer sein sollte (Soll > 0), warnt sichtbar bei 0 Treffern und bei einem gerissenen Seitenriegel — nicht nur bei einer Ausnahme. `?? []` auf eine geänderte Antwortform macht sonst aus „Quelle kaputt“ still „nichts zu tun“ (PR 2823, JW-Joyn-Liste: One Piece wäre wieder 28 Tage liegen geblieben). Der Test fährt eine Attrappe mit leerer Antwort und erwartet die Warnung.

## Leere Eingabe ist kein Erfolg (09.11.2026)

„Nichts zu tun“ zählt nur als ok, wenn die Eingabeliste nachweislich geladen und nicht leer war. `readJson(…, [])` als Rückfall verdeckt sonst den Ausfall: der Lauf meldet Null statt Fehler (PR 3299, A1).

## Verwandte Regeln

- `pruefen-und-belegen`: misst, statt zu vermuten — hier geht es um das, was gar nicht erst
  gemessen wird, weil es vorher wegfällt.
- `wissen-veraltet-nie`: eine Arbeitsliste, die aus solchen Ausfällen entsteht, wird auch wieder
  abgeräumt.

## Titel wegen Weg verworfen (22.11.2026)

Ein Filter, der über den Titel entscheidet, obwohl die Eigenschaft am Weg hängt (Release, Stream, Link), verwirft stumm ganze Anime („⊘ Disc" und Yaiba). Beim Ändern eines Ausschlusses oder einer Kombination fragen: Welche Einheit entscheidet, welche trägt die Eigenschaft? Pflicht-Fixture: ein Titel mit mehreren Wegen, davon einer ausgeschlossen. Ort der Weg-Logik: `web/src/lib/wege-filter.ts`.
