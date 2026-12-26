## Handlung: die Seite zeigt nur unseren Satz (26.12.2026)

Vorgabe von Daniel: keine Langtexte auf der Seite, im Datenbestand bleiben sie; je Staffel der eigene Satz, nie der eines anderen Teils; ohne Satz ein deutlich abgesetzter Hinweis.

- **Bestand und Auslieferung:** `public/data/synopses/` ist der Bestand und behält `de` und `en` (`check-handlung-satz-bestand.ts`, `check-handlung-quelle-bestand.ts`, `tools/handlung-luecken.ts` lesen sie dort). `dist/data/synopses/` bekommt sie nicht: `fuerAuslieferung` (`pipeline/lib/handlung-ausliefern.ts`), aufgerufen beim Übersetzen in eigene Kennungen (`pipeline/lib/ausgabe-kennung.ts`). Eine zweite Ablage für die Texte gibt es darum nicht.
- **`umfang: reihe`:** Der Satz beschreibt nur die Reihe. Er bleibt in der Handdatei und im Bestand (`satzReihe`), geht aber nicht mit; der Titel zeigt den Hinweis. Derselbe Satz bei mehreren Titeln ohne diese Angabe ist ein Fehler (`satzDateiFehler`).
- **Karte:** `plotVon` (`web/src/components/detail/plot.ts`) unterscheidet „noch nicht da oder nicht ladbar“ (keine Karte) und „geladen, kein Satz“ (Hinweis, `web/src/components/handlung-offen.tsx`). Ein Fehlschlag beim Laden wird nicht gemerkt, eine fehlende Datei (404) schon.
- **Titel hinter dem Schalter „ohne deutsche Synchro“:** ohne Eintrag keine Karte. Der Hinweis verspricht einen Nachtrag, und zu diesen rund 17.800 Titeln sammeln wir nichts.
- **Quellenangabe:** „anime-kalender.de“, nach einem Tipp die Quellen (`deSource`, `eigen`). `nurEn` merkt sich, dass nur AniList eine Beschreibung führt.
- **Titelseiten:** `build-share-pages.ts` schreibt den Satz, ohne Satz nichts; der Hinweis stünde sonst gleichlautend auf vielen Seiten für Suchmaschinen. Die Seite selbst zeigt ihn nach dem Start.
- **Bühne:** Die eingefrorenen Fälle (`web/buehne/faelle.json`) stammen meist aus der Zeit vor den Sätzen und zeigen deshalb den Hinweis, bis sie neu geschnitten werden.
