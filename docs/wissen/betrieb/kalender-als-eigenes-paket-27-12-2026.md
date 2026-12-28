## Der Kalender hat sein eigenes Paket (27.12.2026, N149)

Befund: Der Kalender steckte mit 16 KB im Start-Bündel. Wer News, „Entdecken“ oder die Datenbank direkt öffnete, wartete auf ihn, ohne ihn zu sehen.

- **Abgetrennt** in `KalenderBereichLazy.tsx`. Platzhalter ist das Wochen-Skelett, das der Start ohnehin zeigt.
- **Auf seiner Adresse** (auch `#/agenda`, `#/favoriten`, Monat) lädt ihn das Skript im Kopf neben dem Bündel (`tools/vite-vorladen-pakete.ts`); Daten und Paket kommen zusammen an (`mitPaket`).
- **Auf jeder anderen** lädt ihn `starteVoll` vor den vollen Dateien: sobald die Bilder der Ansicht stehen, spätestens nach 6 s, bei einer Berührung sofort. Hinter dem Panel eines Titels kommt er nach dem Panel (`zeigeWoche`).
- **Offline:** Der Service Worker liest beim Einrichten nur `src` und `href` der Startseite. Das Paket steht nur in der Liste des Vorlade-Skripts, er sucht es dort. Die Liste der Bilder von „Entdecken“ beginnt genauso (`["",`), darum sucht er nach `["","woche"`.
- **Texte:** Der Kalender nennt nur frühe Texte und lädt `i18n-spaet.ts` (19 KB) nicht. Seit der Tab-Titel (unten) die Antwortregeln des Panels nicht mehr in den Start zieht, nennt dort niemand mehr deren 43 Texte: Sie liegen jetzt in `i18n-antwort.ts` und kommen mit dem Panel.
- **Tab-Titel** (`lib/tab-titel.ts`): Er zog die Folgenrechnung des Panels (4 KB) in den Start, obwohl er sie nicht liest. Über 22.360 Titel gleich.

**Falle: abtrennen allein macht den Kalender langsamer.** Rollup legt jedes geteilte Modul in eine eigene Datei. Der Kalender bestand aus neun Dateien, zusammen 6 KB schwerer als vorher (jede wird für sich gepackt), und stand gedrosselt 80 bis 140 ms später da. Zwei Schritte haben das behoben: `tools/vite-buendel-schnitt.ts` legt ihn in zwei Dateien (eine teilt er sich mit der Datenbank), und Tab-Titel und Texte machen den Start für alle leichter.

**Damit er nicht zurückrutscht:** Ein statischer Import irgendwo auf dem Weg genügt. `pipeline/check-kalender-paket.ts` geht die Importe ab `main.tsx` durch und nennt den Weg, der Bau bricht mit derselben Angabe ab. `tools/start-budget.mjs` zählt das Paket mit, `daten-adressen-pruefen.mjs` verlangt es im Vorlade-Skript.

**Lighthouse** mobil, alter und neuer Bau im Wechsel, ausgeliefert wie live, Median aus fünf Läufen:

| Seite | LCP s |
|---|---|
| Kalender | 0,99 → 0,98 |
| News | 3,53 → 3,29 |
| Entdecken | 2,78 → 2,63 |
| Abo | 2,32 → 2,17 |
| Verpasst | 2,26 → 2,17 |
| Saison | 2,32 → 2,32 |
| Datenbank | 3,09 → 3,08 |
| Monat | 4,42 → 4,42 |

**Echte Drosselung** (Pixelbreite 390, CPU vierfach, 1,6 Mbit/s, 150 ms): erste Karte der Woche 1,73 → 1,73 s (elf Läufe), Panel der Titelseite 3,04 → 2,89 s (neun). CLS überall 0.

**Verworfen:** das Vorlade-Skript vor Bündel und Stylesheet stellen. Die Dateien starten dann früher, teilen sich aber die Leitung mit dem Bündel; der Kalender wurde 40 ms langsamer, News und „Entdecken“ blieben im Streubereich.

**Preis:** Wer in der ersten Sekunde nach dem Öffnen der News in den Kalender wechselt, wartet 3,6 statt 3,4 s. Beide Male fehlen noch die vollen Dateien (500 KB), jetzt kommt das Paket dazu. Danach steht der Kalender beim Wechsel so schnell da wie vorher (0,34 statt 0,33 s).

**Nachgemessen am 28.12.2026**, nach dem Umbau der News (PR 8443) und der Wochendatei (PR 8442), auf einem Rechner, der nebenher anderes baute:

- Start-Bündel 148,9 → 128,9 KB gzip. Die Startseite selbst (`tools/start-budget.mjs`, Kalender mitgezählt) 187,8 → 187,2 KB: Dort lädt das Paket ja mit.
- Echte Drosselung wie oben, Median: erste Karte der Woche 1,87 → 1,85 s (17 Läufe), große Kachel der News 1,84 → 1,72 s, Abo erste Zeichnung 1,71 → 1,56 s (je 4 bis 5 Läufe).
- Lighthouse, Median aus drei: Kalender 1,05 → 1,00 s, News 3,12 → 3,01 s, „Entdecken“ 2,74 → 2,60 s, Abo 2,48 → 2,39 s.
- **Falle beim Messen:** Kennt der Bau die laufende Woche nicht mehr (Montag früh, Datenstand vom Sonntag), startet der Kalender aus den vollen Dateien, die erste Karte kommt erst nach 4,5 s. Dann misst man den Ersatzweg, nicht den Start.
