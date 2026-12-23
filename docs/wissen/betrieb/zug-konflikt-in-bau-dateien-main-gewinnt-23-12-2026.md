## Zug-Konflikt in Bau-Dateien: main gewinnt an allen drei Stellen (23.12.2026)

**Anlass:** Lauf 51247002620, „ALARM Nachzug: Konflikt beim Holen von main in den Zug (public/data/datenbank-kopf.json)“. PR 7796 hatte die Kopfdatei auf `zug` neu erzeugt, der Bestandsbau auf main auch (eine Zeile JSON, also immer Konflikt). `mergeAuf` (Bot-Stand und Nachzug) kannte gar keine Ausnahme.

**Regel** (`tools/zug-bau-dateien.mjs`, `mainGewinnt` + `loeseMergeKonflikt`, für `bereiteFahrt`, `holeBotStand`, `nachzug`): main gewinnt bei `BAU_DATEIEN` (Ausgaben nur von `pipeline/bau/`), `ZUG_BOT_DATEIEN` und `istBotDatei`. Jede andere Konfliktdatei hält wie bisher an (Merge abgebrochen), genannt wird nur sie. Die Log-Zeile nennt die gelösten Dateien (ab 21 gekürzt, weil sie als PR-Kommentar geht).

**Nicht in der Liste**, weil andere Schreiber: `voices/`, `pruefstand.json`, `prime-suche.json`, `pruefliste-stand.json`, `blocker.json`. Neue Bau-Ausgabe: in `BAU_DATEIEN` eintragen, sonst hält ihr Konflikt den Zug an.

**Auch beim Bot-Stand:** `main` bekommt den Stand, den der Bau von main zuletzt schrieb. Er kann bis zum Bau nach der Fahrt (`bauUndDeployBefehle`) älter sein als der neue Code; das gilt schon für jede Datei, die der Zug nicht neu erzeugt, und die Kopfdatei zählt nur am eigenen Tag (`kopfGiltHeute`). Die Alternative „keine Fahrt“ prüfte nichts Zusätzliches: die nächste Fahrt löst denselben Konflikt genauso, und die Kette baut die Daten vor `check:bestand` neu.
