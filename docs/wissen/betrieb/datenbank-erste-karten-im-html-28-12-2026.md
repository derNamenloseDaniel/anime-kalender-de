## Datenbank: die ersten Karten stehen im HTML (28.12.2026, N208)

Befund: Auch nach [erst die Karten, dann Filter und weitere Cover](datenbank-erst-die-karten-28-12-2026.md) lag die Datenbank in Lighthouse bei 2,6 s. Der Rest war das Start-Bündel (127 KB, davon 55 KB React). Das erste Cover war längst geladen und wartete darauf, dass React die Karte zeichnet.

**Was kleinere Dateien gebracht hätten** (an den Artefakten nachgerechnet, `LCP` 2641 ms): Bündel −16 KB nichts, −20 KB 150 ms; Kopfdatei −8 KB allein nichts, mit −12 KB am Bündel 100 bis 120 ms. Darum der andere Weg.

**Änderung** (`pipeline/lib/datenbank-rohbau.ts`; der gemeinsame Teil in `ansicht-rohbau.ts` und `rohbau-skript.ts`)

- **Rohbau:** Der Bau zeichnet Kopfleiste, Werkzeugleiste und die ersten vier Karten mit den echten Bausteinen und der echten Kopfdatei und legt sie über den Ladeschirm von `/datenbank/` (HTML 6,8 → 11,8 KB gepackt, passt noch in die erste Runde der Leitung).
- **Er gilt nur, wo er dasselbe ist:** unter 640 px Breite, bis 960 px Höhe, am Tag des Baus, beim ersten Aufruf, ohne gemerkte Listen, Filter oder Ecchi. Sonst bleibt es beim Gerüst.
- **Bündel:** Es lädt weiter vom ersten Byte an, startet aber erst, wenn das Cover gezeichnet ist, spätestens nach 600 ms. Am langsamen Handy ist es dann noch unterwegs.
- **Wechsel:** Der Rohbau geht, wenn die echte Liste steht und ihr erstes Cover gezeichnet werden kann. Ein Tippen davor trifft danach dieselbe Stelle.
- **Wartende Cover** sind unsichtbar statt leer: Um ein Bild ohne Quelle zeichnet der Browser einen grauen Rahmen.

**Messung** (Basis: Zug mit PR 8505; Aufbau wie dort, alt und neu im Wechsel):

| ms | Basis | mit Rohbau |
|---|---|---|
| Lighthouse LCP (Median aus sieben) | 2622 | 1838 |
| gedrosselter Browser: erstes Cover zu sehen (Median aus neun) | 2176 | 916 |
| echte Karten bedienbar | 2063 | 2107 |
| alle Cover im Bild | 3785 | 3834 |
| Blockierzeit | 263 | 260 |

CLS bleibt 0. Kalender, News, Entdecken und Saison unverändert. Preis: 5 KB mehr HTML, die Karten sind rund 45 ms später bedienbar.

**Falle: Warum das Bündel warten muss.** Lighthouse rechnet jedes Skript mit, das vor dem größten Bild **lief**, nicht jedes, das vor ihm geladen war. Ohne das Warten lief das Bündel auf dem schnellen Rechner vor dem ersten Zeichnen, der Wert blieb bei 2620 ms. Zwei `requestAnimationFrame` reichen dafür nicht, sie laufen auch, bevor das erste Bild am Schirm ist; erst der Eintrag `largest-contentful-paint` belegt es.

**Falle: Fehler vor dem Körper.** Fehlt das Bündel im Netz, meldet das Vorladen im Kopf den Fehler, bevor der Ladeschirm gelesen ist. `melden` in `web/index.html` fand dann keinen Platz, und das Gerüst blieb für immer; jetzt wartet die Meldung auf den Körper (`tools/ladeausfall.test.mjs`).

**Falle: Zeichnen im Bau.** `renderToStaticMarkup` kennt keine Portale und braucht bei `useSyncExternalStore` den dritten Wert. React stellt jedem Bild mit hohem Vorrang ein Vorladen voran; es fällt heraus, sonst lüde das Cover auch, wenn der Rohbau nicht gilt.

**Wächter:** `pipeline/check-datenbank-rohbau.ts` (Bau, Seite und Skript im nachgebauten Browser), `rohbauMaengel` (`rohbauten.ts`) in `check-teilseiten.ts` (nach jedem Bau), Mutanten `datenbank-rohbau.json`.

**Seit demselben Tag auch für die [News](news-erste-kacheln-im-html-28-12-2026.md).** Offen: Vor dem ersten Cover nur 12 statt 60 Karten zeichnen verkürzt nur noch die Zeit, bis die Karten bedienbar sind (vorher gemessen: 80 ms).
