## Eine Pille je Anbieter und Bereich (22.12.2026)

Anlass Berserk: Prime stand im Abo und unter Kauf/Leihe mehrfach, überall mit Kalenderknopf, das Abo mit 25 statt 13 Folgen und ohne Hinweis auf den Aniverse-Kanal.

- **Zusammenfassen:** Je Bereich (Abo, Kauf/Leihe, weitere) steht ein Anbieter einmal. Ab zwei Wegen wird daraus die Sammel-Pille (`sammel-pille.tsx`), jeder Weg ist darin eine Option mit eigenem Link. Ein einzelner Weg bleibt die kompakte Pille.
- **Kanal und Knöpfe:** seit 23.12. ein Knopf je Seite und überall dieselben Zeichen, siehe [prime-pille-nach-seiten](prime-pille-nach-seiten-23-12-2026.md).
- **Kalenderknopf:** nur an der Option, bei der noch etwas aussteht (`terminZumMerken`, `kuenftigerTeil` in `weg-termine.ts`). Ein Kanal-Termin gehört nie zu einem Kauf-Weg.
- **Folgen:** Steht ein Teil noch aus, zählt beim Weg nur, was erschienen ist (`bereicheAusTeilen`).
- **Kanal aus Terminen:** `pipeline/bau/kanal-aus-handtermin.ts` setzt ihn nur aus Handterminen, die eindeutig zu dem einen Abo-Weg gehören.

Ersetzt: eigene „Crunchyroll-Kanal“-Pille neben Prime (20.12.), Jack mit drei Netflix-Pillen (14.10.), „sonst bleiben beide“ (18.09.).

Prüfung: `pipeline/check-pille-je-anbieter.ts`, Mutanten `tools/mutationen/pille-je-anbieter.json`.
