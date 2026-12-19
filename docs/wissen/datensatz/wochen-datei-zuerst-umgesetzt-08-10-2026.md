## Wochen-Datei zuerst umgesetzt (08.10.2026)

**Bau.** `bau/13-8-wochen-datei.ts` schneidet nach dem Titelrang `woche.json` aus `titles-core.json`, `releases.json`, `events.json` (Logik in `shared/wochen-datei.ts`):
Montag–Sonntag der Bauwoche (`todayIso()`, Europe/Berlin), dazu alle Releases der gezeigten Titel (`istPremiere` zählt über sie) und je Titel die letzte schon
erschienene Folge vor der Woche (`neuesteErschienen` für „N neu"). Reihenfolge der vollen Dateien bleibt. **Zusicherung** (Bau bricht ab, `check:logic` → `check-wochen-datei.ts`; der Teil am Bestand: `check-wochen-datei-bestand.ts` in `check:bestand`):
jeder Termin, jedes Release, jeder Titel steht byte-gleich in den vollen Dateien (auch nach der Übersetzung in `ak`), jeder Termin der Woche steht drin, jeder Termin hat Release und Titel.
Größe 30,9 KB gzip (166 KB roh; 107 Termine, 56 Releases, 39 Titel); der Repo-Zuwachs ist ein Tagesdiff dieser Größe, die veröffentlichte Seite wächst um dieselbe Datei.

**Start.** `lib/start-daten.ts` (`useStartdaten`): Die Wochenansicht holt `woche.json` + `meta.json` und rendert daraus; `data` ist die Wochen-Datei nur, solange sie reicht
(Wochenansicht, keine Suche, Anker **und** heute in ihrer Woche – sonst fehlten inzwischen erschienene Folgen). Panel, andere Ansichten, Suche, andere Wochen warten wie vorher
auf `voll` und lösen das Laden sofort aus; sonst beginnt es, sobald die Karten im Sichtfeld ihr Bild haben (spätestens 6 s), im Leerlauf, oder sofort bei Tippen/Scrollen/Taste.
Ein Skript im `<head>` (`tools/vite-vorladen.ts`) wählt per Adresse, ob `woche.json` oder die drei vollen Dateien vorgeladen werden, und meldet das als `window.__akWoche`.
Fehlt oder veraltet die Wochen-Datei, läuft der Start wie vorher. Bis die vollen Daten da sind, zeigt das Datumsfeld (`DatumSprung`, nur ab `sm`) nur die Zählung der Woche.

**Gemessen** (`ladegewicht-messung.mjs --lokal`, Handy 390 px, 1,6 Mbit/s + 150 ms, CPU 4×, Median von 5), vorher → nachher: erste Wochenkarten 3,60 s → **2,27 s** (−1,33 s);
erstes Karten-Bild 4,75 s → 2,84 s; Bytes bis zu den Karten (ohne Bilder) 568 → ≈ 295 KB gzip; TBT 673 → 568 ms; CLS 0 → 0; FCP/LCP-Element im Harness (Marke im Gerüst) 1,7 → 1,8 s.
Alle Nicht-Bild-Dateien fertig erst nach ≈ 11,8 s statt 3,1 s (Nachladen hinter den Bildern); Gesamtbytes ohne Bilder +33 KB (die Wochen-Datei). Ergebnis der Wochenansicht
Byte-gleich zum alten Build (`main`-HTML nach dem Nachladen, 173.450 Zeichen), einziger Unterschied zwischen frühem und spätem Stand ist das scrollabhängige `aria-current` am Heute-Knopf (auch im alten Build).
