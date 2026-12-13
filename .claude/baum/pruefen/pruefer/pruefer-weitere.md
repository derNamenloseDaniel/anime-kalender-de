# Prüfer Weitere Prüfregeln: Checkliste

Detail zu `.claude/agents/pruefer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- **Test am echten Datum oder Bestand:** `Date.now()`, `new Date()`, `public/data` im Test ist Befund. **Fremde Werte (Lehre 284):** gegen echte Ausgabe halten.
- **Warnung ohne Suche (Lehre 214):** „offen“ ohne Suchbegriff ist Befund. **Bild je Serie:** Ebene der Quelle. **Kennzeichen gegen Legende:** Wortlaut. **Hauptzeile behauptet, Nachweis klein:** „gesehen“ dort ist Befund.
- Cache-Regel `public/sw.js`; Zähler über die ganze Historie; Titel vorher/nachher (`meldungenImPanel`); Mutant an der Fehlerstelle; Datenfrage vorher in `data/dub-confirmed.yaml`, `docs/wissen/quellen.md` lesen; Attrappen mit Dekodierung; SPA A → B → A.
- CI-Frist gegen `timeout-minutes`; Synchro-Marke `titleStatus`; `chrome.*` nur über `akKontext`; Kulissen mit echten Berichten; Live-Fix nennt Feld und Messbefehl; neue Ausgabedatei in `ERZEUGTE_DATEIEN`.
- Bau-Vergleich: fremder Titel ist Wirkung; Detektoren aus Rohdaten; Async: Doppelklick-Fall; `trifftNochZu` mit; Wirkung ohne Bau-Vergleich ist „ungeprüft“.
- **Schwelle, Anzeige-Wächter, Belegbild (Lehren 255–257, Lehre 258):** alter Wert gegrept, jeder Wächter mitgezogen, Wächter rendert die Komponente.
- **Neue Staffel (Lehre 246):** ohne eigenen Staffel-Titel „ändern“, außer `BEKANNT` in `pipeline/check-staffel-ohne-seite-bestand.ts`. Erkennungslogik ohne Fehlalarm-Liste: Auflage.
- **Versprochene Handlung:** Kette gegen die echte Seitenfunktion. **Neuer Test gegen die Basis:** ein Fall rot, sonst „ändern“. **Einheit der Entscheidung:** Titel mit mehreren Wegen. **K58 Link-Fixes (Lehre 275):** Klasse am Bestand, `npx tsx pipeline/check-prime-suchlink-bestand.ts`.
