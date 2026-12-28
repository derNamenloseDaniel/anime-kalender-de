## Terser packt die Skripte statt esbuild (28.12.2026, N187)

Anlass: Das Start-Bündel ist auf jeder Seite der größte Brocken vor dem größten Bild, und das Start-Budget war mehrmals so knapp, dass die Auslieferung stand.

- **Änderung:** `build.minify: 'terser'` in `vite.config.ts`, `terser` als Entwicklungspaket in fester Fassung (5.51.4). Nur Voreinstellungen: keine `unsafe`-Option, keine gekürzten Eigenschaftsnamen. Es betrifft die Webseite, nicht Bühne, Worker und Erweiterung.
- **Größe:** Startgröße 186,4 → 182,5 KB (gzip), Start-Bündel gepackt wie live (zstd) 133,1 → 129,0 KB, alle Skripte zusammen 332 → 324 KB.
- **Preis:** Das Packen dauert auf dem Cloud-Rechner 13 bis 15 statt 4 s.
- **Lizenzhinweise:** Von den fünf gleichlautenden Köpfen der React-Pakete (Meta, MIT) bleibt einer im Start-Bündel stehen.
- **Verworfen:** mehr Durchläufe (`compress.passes` 2 oder 3): 0,2 KB weniger, über eine Sekunde mehr je großem Bündel. Lightning CSS für das Stylesheet: 0,1 KB weniger.

**Lighthouse** mobil, alter und neuer Bau im Wechsel, ausgeliefert wie live, Median aus sieben Läufen:

| Seite | LCP ms |
|---|---|
| Kalender | 986 → 981 |
| Datenbank | 3523 → 3223 |
| Entdecken | 2625 → 2622 (mit [kleinen Covern](entdecken-kleine-cover-28-12-2026.md) 2370 → 2171) |
| News | 2620 → 2617, elf weitere Läufe 2622 → 2483 |

News liegt damit an der Kante: Unter 2,5 s waren 3 von 18 Läufen vorher und 9 von 18 nachher.

**Blockierzeit auf einer geteilten Maschine:** Die Werte aus Lighthouse und aus `longtask` streuten um das Zehnfache, je nachdem, was nebenan lief. Belastbar war erst die reine CPU-Zeit des Hauptfadens (`Performance.enable` mit `timeDomain: 'threadTicks'`, 21 Läufe im Wechsel): News 129 → 122 ms, Woche 135 → 130 ms, Datenbank 211 → 205 ms Skript.

**Wer im gebauten Code Text sucht**, hängt am Kürzer: `tools/daten-adressen-pruefen.mjs` (Kennungen als `"name":"kennung"`) und `tools/notbetrieb-vm/vm-lauf.sh` (Adresse des Newsletters). Beide finden ihr Muster auch bei Terser. Der Service Worker liest nur die HTML-Seite.
