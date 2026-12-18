<!-- Fortsetzung von „Ein geklärter roter Lauf wird entfernt“ (Teil 3 von 3), Teil 1: ein-geklaerter-roter-lauf-wird-entfernt.md -->
`ROT im Verlauf` nennt das Alter und erscheint nur, wenn kein grüner Lauf desselben Workflows (`gh run list`) danach kam; `abgebrochen` verdeckt einen Fehler nicht. **Ein grüner Lauf mit Warnung (`DATEN_WARNUNG`, Zustand `warnung`) heißt seit 16.11.2026 `WARNUNG im Verlauf: <Art> — … (vor N h, kein Lauf ohne Warnung danach): <Warntext>`** (Text aus der Notiz der Lauf-Meldung, auf 160 Zeichen gekürzt; ein Abruf `?verlauf=<Art>` je Warnung; `verlaufsZeile` in `tools/laeufe-abruf.mjs`). Anlass: Bestandsbau 43836990379 war grün, die Zeile sagte „ROT“ und nannte nicht, was gewarnt hatte. Der Schritt ist in der Notiz nicht enthalten, der Warntext benennt die Prüfung (z. B. „Streaming-Abdeckung gesunken“). Dazu `STILLSTAND: public/data seit N h unverändert`: letzter Commit auf `public/data` älter als 8 h (gesunde Nachtlücke gemessen 6,2 h am 17.10., Stillstand 17.10. 11,4 h); `STILLSTAND?` heißt, die GitHub-API war nicht lesbar (Rate-Limit, kein JSON).


Es liest die roten Läufe aus der App und nimmt genau die ab, die **überholt** sind — also die,
deren Workflow danach erfolgreich durchgelaufen ist. Das ist gemessen, nicht angenommen: Ein
roter Lauf ohne grünen Nachfolger bleibt stehen, denn der ist ein offenes Problem. `--trocken`
zeigt nur, was geschähe.

**Die Prüffrage gehört an das Ende jeder Antwort, die einen Lauf betraf:** *Steht in der App
noch etwas Rotes, das ich längst geklärt habe?* Ein Vorsatz, der bei jedem einzelnen Fix neu
eingehalten werden muss, wird übersehen — ein Aufruf nicht.

