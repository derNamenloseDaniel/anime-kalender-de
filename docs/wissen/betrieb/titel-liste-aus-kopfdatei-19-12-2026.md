## Seite „Titel“: Liste hinter dem Panel aus der Kopfdatei (19.12.2026, N-640)

Befund (Kette 19.12., Handy): `#/datenbank?t=21` hatte vor dem LCP rund 1,8 MB angefragt, LCP-Element ein Kachelbild der Liste. Die Liste hinter dem offenen Panel stand erst, wenn `titles.json`, `synonyme.json` und `cartoons.json` (zusammen rund 1,3 MB gzip) da waren: Das Kachelbild gab es vorher nicht, sein Lantern-Graph hing an diesen Dateien. Die Bilder allein (N-632) waren nur ein Teil.

- **Liste:** Bei offenem Panel mit Kern-Titel (`kopfBildZuerst`) und Vorgabe (`kopfListeMoeglich`: keine Filter, Relevanz, Staffeln einzeln, ohne Titel ohne Synchro, Ecchi aus) steht die erste Seite aus `datenbank-kopf.json` (rund 30 KB gzip, `ladeKopfListe`, nach dem Kopfbild, nur wenn die Datei heute oder gestern gebaut ist). Dieselben 60 Titel in derselben Reihenfolge wie der Anfang der vollen Liste (`pruefeDatenbankKopf`). Jeder andere Fall bleibt wie vorher.
- **Große Dateien:** `titles.json` samt Synonymen und Cartoons laufen danach über den Plan `planeNachladen` (sichtbare Bilder der Liste fertig, Leerlauf, oder sofort bei Bedienung; spätestens nach 6 s), nicht mehr sofort nach dem Kopfbild (`starteDatenbankLaden` ohne `start`).
- **franchises.json:** wartet mit, solange die großen Dateien eingeplant sind (`erwarteGrosse`, `nachGrossen`; frei mit der Anforderung von `titles.json` oder dem Abbruch), sonst liefe sie allein vor den Kachelbildern.
- **Messen ohne Server:** `page.route` liefert `dist/` aus, Leitung 1,6 Mbit/s mit 150 ms, CPU 4×; Cover als echte JPEG-Dateien: Mit einem 1-Pixel-Bild als Cover wird ein Text zum LCP-Element, und die Messung zeigt die Kachelbilder nicht.
- **Wirkung auf den Handy-LCP gemessen nur im Modell**; maßgeblich bleibt die Lighthouse-Messung der Kette.
