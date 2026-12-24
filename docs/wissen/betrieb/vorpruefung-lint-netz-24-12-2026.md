## Vorprüfung fährt den Lint der Kette und die Netz-Wache (24.12.2026)

**Anlass:** PR 7960 verlor zwei Kettenläufe an `'DOMMatrix' is not defined` in einem neuen Test und an einem Browser-Test ohne Netzsperre. Die Vorprüfung lintete nur `web/src`.

**Neu (`tools/pr-vorpruefung-lint.mjs`, immer, ohne Zeitgrenze und Basisvergleich):** die eslint-Aufrufe aus `package.json` je auf die geänderten Dateien; `test-netz-wache.mjs --dateien`. Fehlt das Werkzeug, ist das rot.

**Neu als feste Wächter:** `wissen-pfade` (geänderte `.md`, gelöschte Datei), `pr-nur-doku-inventar.test` (neue Prüfdatei), `browser-weiche.test` (Test unter `tools/`), `check-patchnotes` (Patch Notes).

**Rote Ketten vom 17. bis 24.12.** (`pr-pruefung.yml`, 123 Läufe, jeder zweite bis zur Abrufgrenze gelesen: 58; gezählt Läufe je Prüfung):

| Läufe | Prüfung | Stand |
|---|---|---|
| 10 | `mutantenname-zeile.test` | schon drin |
| 10 | `check-banner-vorladen` | rot auf `zug` (18.12.), nicht vom PR |
| 7 | Datenbilanz | braucht den Bau |
| 6 | `md-groesse` | schon drin |
| 5 | `mutationsanker-zeilen.test` | schon drin |
| 4 | `wissen-bezeichner` | nicht aufgenommen: lokal 45 s |
| 3 | `pr-nur-doku-inventar.test` | neu, 2 s |
| 2 | `wissen-pfade` | neu, 6 s |
| 2 | `wissensbaum-erhalt.test` | schon drin |
| 2 | `daten-detektiv-regeln-rundgang.test` | hängt am Datenstand |
| 2 | Disc ohne Produktseite (Bestand) | braucht den Bau |

Alle übrigen: je 1 Lauf. `check-patchnotes` (6 s) kam dazu, weil sein Fund (Untertitel über 10 Wörter) einen Lauf mit 19 roten Jobs verursachte.
