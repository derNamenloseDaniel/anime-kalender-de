## Titel in der Raute startet aus seiner Titelseite (26.12.2026)

Befund: `#/woche?t=<ak>` und `#/datenbank?t=<ak>` (Mail, geteilte Links, Patch Notes) warteten auf die vollen Dateien (rund 500 KB), Titel ohne Termin danach auf `titles.json`, erst dann auf das Panel-Paket. Dieselben Titel standen unter `/t/<ak>/` in 0,9 s ([Vorarbeit](titelseite-startet-aus-der-seite-25-12-2026.md)).

- **Ablauf:** Das Skript im Kopf (`tools/vite-vorladen-titel.ts`) holt zuerst `/t/<ak>/` (11 KB), dann `meta.json` und das Panel-Paket. Die Seite liefert Name, Kurztext, Banner-Adresse und Startdaten; die App liest sie aus `window.__akTitelSeite` (`web/src/lib/geholte-titelseite.ts`). Danach gilt der Weg der Titelseite, auch für `/t/<ak>/#/datenbank`.
- **Keine Seite** (Titel ohne Synchro, Fehlerantwort, 3 s ohne Antwort): Das Skript lädt sofort die vollen Dateien vor, sonst wie vorher.
- **Wer hat eine Seite?** Alle Titel aus `titles.json` (2.946), unter ihrer Kennung. Cartoons (1.554) und westliche Filme (2.412) stehen unter ihrem Namen, `/t/-<Nummer>/` gibt es nur für die mit Termin. Titel ohne Synchro (17.860) haben keine. Zusammengelegte Titel haben eine Weiterleitung: mit `canonical` auf die neue Seite, ohne auf das Panel.
- **Cartoons und westliche Filme:** `cartoon-seiten/<letzte Ziffer>.json` nennt den Namen zur Nummer, auch für zusammengelegte (rund 5 KB gzip). Eine Datei für alle wog 54 KB, seit der Bestand 2.412 Filme führt; eine Weiterleitung je Titel wären knapp 4.000 Dateien.
- **Eigene Links:** `titelZiel` (`shared/teilen.ts`) nimmt die Seite nur, wenn es sie sicher gibt. Der Worker erkennt das an `reihen.json` (genau der Hauptbestand; `check-teilseiten.ts` prüft es am Bau). News nennen auch Titel ohne Synchro (zurückgezogene Ankündigungen), dort bleibt das Panel.
- **Push bleibt bei der Raute:** Der Service Worker öffnet auch einen Pfad. Ein offener Kalender auf der Startseite wechselt mit der Raute aber ohne Neuladen zum Titel, mit einem Pfad lädt er neu (gemessen), anderswo in beiden Fällen.
- **Falle Reihenfolge:** Stand der Abruf der Seite hinter den Paketen, kam er unter HTTP/1.1 als letzter an (nach 3,6 s).
- **Falle später Name:** Kommt der Kurztext erst nach dem ersten Zeichnen dazu, schiebt er das Gerüst (CLS 0,12).
- **Falle Schließen:** Ohne Vorbereitung kam die Liste am gedrosselten Handy 5,5 s nach dem Schließen, weil Paket und Kachel-Datei erst dann luden. Jetzt liegen Kopfdatei und Paket nach dem Bild des Panels bereit (`zeigeDatenbank`).
- **Falle leerer Datensatz:** Hinter dem Panel steht nur `meta`. `useNachladeTitel` bekommt dann nichts, sonst hingen die nachgeladenen Listen an diesem Datensatz und fehlten dem vollen.
- **Banner:** `w1280` bleibt bei Handys mit 2,6-facher Pixeldichte. `w780` (76 statt 163 KB im Median aus 24 Bannern) ist im Panel-Kopf sichtbar weicher; bei bis zu doppelter Dichte nimmt der Browser `w780` schon selbst.
- **Wächter:** `pipeline/check-titel-raute.ts`, `tools/worker-mail-titel-link.test.ts`, `titel-raute.json`.

**Messung** (Cloud-Container, alt und neu im Wechsel, Median aus fünf Läufen, AniList-Cover gesperrt; Lighthouse mobil):

| Seite | LCP s | Spanne alt → neu | CLS | KB |
|---|---|---|---|---|
| `#/woche?t=21` | 6,01 → 0,91 | 0,9–9,5 → 0,9–4,2 | 0 → 0 | 1843 → 580 |
| `#/datenbank?t=21`, mit Termin | 7,46 → 4,14 | 6,9–7,6 → 0,9–4,2 | 0,001 → 0,001 | 1788 → 570 |
| `#/datenbank?t=1`, ohne Termin | 18,84 → 3,99 | 17,3–19,6 → 3,7–4,1 | 0,001 → 0 | 3814 → 409 |
| Cartoon | 12,67 → 0,93 | 12,6–12,9 → 0,9–4,0 | 0,001 → 0 | 3788 → 425 |
| westlicher Film | 6,52 → 3,64 | 6,3–7,4 → 0,9–3,7 | 0 → 0 | 1539 → 332 |
| zusammengelegter Titel | 7,69 → 4,28 | 6,7–7,8 → 4,0–4,3 | 0,127 → 0 | 1802 → 641 |
| Titelseite `/t/21/` | 4,60 → 4,67 | 0,9–4,7 → 0,9–4,9 | 0 → 0 | 560 → 561 |
| Kalender | 0,95 → 0,95 | 0,9–1,0 → 0,9–1,0 | 0,001 → 0 | 676 → 677 |
| Datenbank | 3,47 → 3,50 | 3,3–3,5 → 3,3–3,6 | 0,001 → 0,001 | 910 → 911 |

**Der LCP eines Titels hat zwei Werte**, auch unter `/t/<ak>/`: rund 0,9 s oder rund 4 s. Das Panel rollt von rechts herein. Ist das Banner da schon geladen, zeichnet der Browser es zuerst außerhalb des Bildes und zählt es nicht, dann gilt der Kurztext im Gerüst. Kommt es später, zählt das Banner. Vergleichbar ist die Zeit, bis das Panel steht (gedrosselt: 1,6 Mbit/s, 150 ms, CPU vierfach):

| Panel steht nach s | alt → neu |
|---|---|
| `#/datenbank?t=21` / `#/woche?t=21` | 5,5 → 3,2 / 6,2 → 3,2 |
| ohne Termin / Cartoon / Film / zusammengelegt | 17,5 → 3,2 / 10,4 → 2,8 / 5,3 → 2,9 / 5,5 → 2,9 |
| Titelseite `/t/21/` (sieben Läufe) | 3,8 → 3,9 |

**Verworfen:** Banner und Name schon vor dem Bündel zeigen brachte beim LCP nichts (3,5 bis 4,1 s). Das Panel-Paket auch auf der Titelseite vorladen: Panel 0,1 bis 0,2 s früher, Name 0,5 s später.

**Offen:** Ein Titel ohne Synchro in der Raute (`#/datenbank?t=5`) braucht gedrosselt weiter rund 28 s, weil er auf `ohne-synchro.json` nach allen anderen Dateien wartet.
