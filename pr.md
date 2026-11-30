<!-- titel: fix(wecker): abgebrochener Lauf sperrt den nächsten Planlauf nicht mehr -->
<!-- zweig: fix/wecker-abbruch-sperrt -->

Der Wochenlauf `refresh-weekly.yml` startete am Montag 30.11. nicht: Der letzte Lauf (28.11. 23:56Z) war `cancelled`, und `startErlaubt` nahm `laeufe[0]` als letzten Start — 3 Tage Abstand sperrten den Slot. `wecker-wache.yml` holte ihn auch nicht nach, weil sie den Abbruch als Start zählte (Frist 192 h).

## Änderung

- `shared/weckplan.ts`: Abgebrochene Läufe zählen für keinen Plan mehr, außer in den ersten 30 min (Schutz vor Doppelstart, z. B. nach Concurrency-Abbruch; bei `nachholen` nie). Ein laufender oder wartender Lauf sperrt jetzt jeden Plan (vorher nur `nachholen`).
- `failure` zählt bewusst weiter: Ein roter Lauf wird von der Wache einmal nachgeholt (`wecker-wache-entscheid.mjs`); würde der Wecker ihn selbst sofort wiederholen, entstünde bei dauerhaftem Fehler eine Stundenschleife.
- `.github/workflows/wecker-wache.yml`: `refresh-weekly.yml` und `freenet-sprache.yml` (gleiche Wochenlogik) mit `:ohne-abbruch`, damit die Wache einen Abbruch nachholt (nach 192 h ohne echten Start).
- `tools/wecker-wache-entscheid.test.mjs`: Verdrahtungstest an die neue Planzeile angepasst.
- `pipeline/check-logic.ts`: vier neue Fälle (rot vor dem Fix: Abbruch 29 h vor dem Slot erlaubt Start; laufender Lauf sperrt; Abbruch vor 10 min und roter Lauf sperren weiter).

## Klasse (14 Tage, `gh api …/runs`)

Nur `refresh-weekly.yml` hat einen Slot durch `cancelled` verloren. Übrige Pläne ohne Abbruch (refresh-data, offizielle-news, meldungskopie, claude-verpasst-recherche, anisearch-katalog, adn-laufende); ladezeiten (5), nacht-pruefung (6), claude-wache-urteil (1) hatten nur `failure`, kein Slotverlust.

Danach Worker-Deploy durch den Deploy-Workflow nach dem Merge.

Patch Notes: keine – intern, Wecker-Logik ohne sichtbare Änderung.
