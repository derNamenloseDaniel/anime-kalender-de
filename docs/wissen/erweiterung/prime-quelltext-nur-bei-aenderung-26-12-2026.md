## Prime-Seiten langsam: Quelltext nur bei Änderung neu bauen (26.12.2026)

Anlass (Daniel): „Amazon prime seiten sind sehr langsam.“ Diagnosebericht: `taktMs` 24, `taktMax` 1769,5, 44 Takte.

**Ursache, gemessen am Nachbau** (3,03 Mio. Zeichen, 29.350 Elemente, 11 Folgen; keine echte Amazon-Seite): Fast die ganze Rechenzeit in `taktSchritt` steckt im Lese-Takt von `seitenLage()`: `documentElement.innerHTML`, XPath nach dem Regionssatz, vier Satzmuster über den ganzen Quelltext. Vorgesehen ist das alle 2 s. Der `message`-Hörer verwarf den Zwischenspeicher aber bei **jeder** Fensternachricht, auch bei fremden; dann las jeder Takt alles neu.

**Umgestellt:**

- `amazon-quelltext.js`: `innerHTML` nur, wenn sich das Dokument seit der letzten Lesung geändert hat (einmal scharfer `MutationObserver`). Das eigene Icon zählt nicht, `akIconZeichnen()` in `box.js` beschriftet es in jedem Takt neu.
- `seitenLage()`: gleicher sichtbarer Text und gleicher Quelltext ergeben dieselbe Lage, XPath und Muster entfallen.
- `message`-Hörer: fremde Nachrichten frischen nur in den ersten 10 s nach Wechsel oder Fortschritt auf (`WECHSEL_FRISCH_MS`), eigene (`ak-…`) immer. **Nicht kürzen:** Das hält den Staffelwechsel so schnell wie zuvor.
- `amazon-player.js`: zwei einzelne Abfragen statt einer Selektorliste; Satzmuster einzeln auf Text und Quelltext; Zeilennummer im einzeiligen Hydration-Block nur am Anfang gesucht.

**Summe `taktSchritt` über 26 s, 52 bis 57 Takte, alt → neu:**

| Lage | ungebremst | Prozessor 6× gebremst |
|---|---|---|
| ruhige Seite | 592 → 358 ms | nicht gemessen |
| Seite ändert sich alle 0,7 s | 588 → 434 ms | nicht gemessen |
| ruhig, zwei fremde Nachrichten je Sekunde | 2114 → 510 ms | 13783 → 2772 ms |
| ändert sich und Nachrichten | 2097 → 906 ms | 13533 → 6481 ms |

**Grenze:** Der einzelne längste Takt bleibt etwa gleich (6× gebremst 422 → 426 ms), denn eine Lesung nach echter Änderung kostet weiter volle Arbeit. Daniels 1769 ms sind im Nachbau nicht erreicht. Ungemessen: ob und wie oft Amazon Nachrichten schickt und wie oft sich die echte Seite ändert. Nächster Beleg ist sein Diagnosebericht mit der neuen Fassung (`taktMs`, `taktMax`).

**Offen, geteilte Datei:** `akIconZeichnen()` schreibt je Takt Beschriftung, Text und Klasse, auch wenn nichts anders ist. `box.js` nutzen auch Netflix und Disney+, deshalb hier nicht geändert.

Tests: `extension/amazon-quelltext.test.cjs`, `extension/prime-seiten-lage.test.cjs`, `extension/amazon.test.cjs`; Mutanten: `tools/mutationen/prime-seiten-lage.json`.
