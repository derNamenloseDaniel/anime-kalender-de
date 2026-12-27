## TV-Karte: der Termin zuerst (27.12.2026, Daniel, Black Fox)

`web/src/components/detail/tv-karte.tsx`, Rechnung in `web/src/lib/tv-termin.ts` und `tv-angabe.ts`, Tests `pipeline/check-tv-karte*.ts`, `check-tv-termin.ts`.

- **Fehler:** Die TV-Pille stand in einer halben Rasterzelle, ihre Fußzeile mit drei Knöpfen brauchte 299 px: Sie ragten auf 400 px bis 142 px und am Rechner bis 159 px heraus. „ProSieben MAXX live“ war größer als der Termin.
- **Karte:** ganze Breite (`col-span-full`), Datum und Uhrzeit sind die größte Schrift, Quelle als Textlink, oben rechts nur der Kalenderknopf.
- **Zustände (`tvZustand`):** `vorher` (Knopf grau, nur Umriss), `laeuft` (gefüllt, nur mit Programmende aus `sendungen`), `begonnen` (heute angefangen, kein Ende bekannt: „läuft“ wäre geraten), `vorbei` (kein Livestream).
- **`begonnen` ist bei ProSieben MAXX der Normalfall:** Das gelesene Programm endet dort am 20.11.2026. Ohne den Zustand verschwand die Karte genau zum Filmbeginn.
- **Uhr:** eine Uhr je Panel (`usePanelJetzt`), der Wechsel kommt mit dem Minutentakt.
- **Wache:** `tools/seiten-bedienung.mjs` prüft täglich jeden Titel mit kommendem TV-Termin auf 320, 390 und 1280 px. Behälter mit `data-pille` müssen ihre Knöpfe umschließen; was `absolute` sitzt (Eckknopf), hängt mit Absicht über.
