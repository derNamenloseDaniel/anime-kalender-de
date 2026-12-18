## AniList-Katalog: Neuanlagen kamen erst im Wochenlauf, formatlose gar nicht (09.10.2026)

„Maiden Blood" (AniList 215791, TV, `NOT_YET_RELEASED`, Start nur „2027") fehlte in `ohne-synchro.json`.
Gemessen am 09.10.2026 an 700 jüngsten AniList-Kennungen (ID_DESC): von 449 mit Startjahr ≥ 2026 oder ohne Datum und
Kennung > 200000 fehlten 63; 28 davon hatten `format: null` (der Nachlauf fragte mit `format_in` und verwarf sie),
32 sind `MUSIC` (gewollt draußen), der Rest Neuanlagen nach dem letzten Katalogstand. Der Jahreslauf 2027 findet den
Titel heute (Seite 3 von 3). Den Katalog holte nur `refresh-weekly.yml`.
Fix: Nachlauf ohne `format_in`, Filter `gehoertInKatalog()` (formatlos nur bei `NOT_YET_RELEASED`); `data:katalog -- --frisch`
läuft täglich in `refresh-data.yml` (laufendes + 3 Jahre, 500 jüngste Kennungen, ~30 Abfragen); danach prüft eine
Stichprobe die 100 jüngsten Kennungen gegen den Katalog und beendet den Schritt sonst rot.
