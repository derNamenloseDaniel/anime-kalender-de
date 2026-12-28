## Terser packt die Skripte statt esbuild (28.12.2026, N187)

Anlass: Das Start-Bündel ist auf jeder Seite der größte Brocken vor dem größten Bild, und das Start-Budget war mehrmals so knapp, dass die Auslieferung stand.

- **Änderung:** `build.minify: 'terser'` in `vite.config.ts`, `terser` als Entwicklungspaket in fester Fassung (5.51.4). Nur Voreinstellungen: keine `unsafe`-Option, keine gekürzten Eigenschaftsnamen. Es betrifft die Webseite, nicht Bühne, Worker und Erweiterung.
- **Größe:** Startgröße 186,4 → 182,5 KB (gzip), Start-Bündel gepackt wie live (zstd) 133,1 → 129,0 KB, alle Skripte zusammen 332 → 324 KB.
- **Preis:** Das Packen dauert auf dem Cloud-Rechner 13 bis 15 statt 4 s.
- **Lizenzhinweise:** Von den fünf gleichlautenden Köpfen der React-Pakete (Meta, MIT) bleibt einer im Start-Bündel stehen.
- **Verworfen:** mehr Durchläufe (`compress.passes` 2 oder 3): 0,2 KB weniger, über eine Sekunde mehr je großem Bündel. Lightning CSS für das Stylesheet: 0,1 KB weniger.

**Wer im gebauten Code Text sucht**, hängt am Kürzer: `tools/daten-adressen-pruefen.mjs` (Kennungen als `"name":"kennung"`) und `tools/notbetrieb-vm/vm-lauf.sh` (Adresse des Newsletters). Beide finden ihr Muster auch bei Terser. Der Service Worker liest nur die HTML-Seite.
