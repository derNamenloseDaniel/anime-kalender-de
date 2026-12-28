## Datenbank: erst die Karten, dann Filter und weitere Cover (28.12.2026, N183)

Befund: Live war die Datenbank die langsamste Ansicht (Lauf 52198379280, Lighthouse mobil: 3260, 3251, 3332 ms). Sie startete schon aus ihrer Kopfdatei. Vor dem ersten Cover lagen noch: das Start-Bündel (130 KB), danach in zwei weiteren Runden ihr Paket (55 KB, davon 30 KB Filterfeld und Texte, die niemand sah, und 5 KB Kopf des Kalenders), daneben zwei Cover (zusammen rund 75 KB) auf derselben Leitung wie das Bündel.

**Änderung**

- **Paket neben dem Bündel:** Das Vorlade-Skript holt es wie bei den anderen Reitern (`tools/vite-vorladen-pakete.ts`).
- **Filter danach:** Feld, Chips und alle Texte sind ein eigenes Paket (`filter/DbFilterLazy.tsx`). Aus der Kopfdatei gestartet, kommt es mit der ganzen Liste oder beim Tippen. Jeder andere Start (Filter oder Suche in der Adresse, Wechsel aus einem Reiter) lädt es daneben und wartet darauf, sonst schöben die Chips die Liste.
- **Eigene Texttafel** (`i18n-spaet-datenbank.ts`, 1 statt 22 KB).
- **Ein Cover nach dem anderen** (`components/kachel-bild.tsx`): Im Kopf der Seite lädt nur das erste, zum Rechner des zweiten steht die Verbindung. Ist das erste zu sehen, kommt das zweite, dann der Rest. Hängt eins, laden nach 3 s alle.
- **Farben des Filter-Knopfs** in `filter/filter-farbe.ts`: Der Import aus `KalenderKopf.tsx` zog dessen Datumswahl mit.

**Messung** (alt und neu im Wechsel, Basis: Zug mit PR 8462; Aufbau wie in [das größte Bild zuerst](news-und-entdecken-das-groesste-bild-zuerst-27-12-2026.md), ausgeliefert mit zstd, Cover in den echten Größen):

| Stand | Lighthouse LCP | gedrosselter Browser LCP |
|---|---|---|
| Basis | 3225 | 2872 |
| + Paket neben dem Bündel | 3224 | 2756 |
| + Filter danach, eigene Tafel | 2927 | 2608 |
| + ein Cover zuerst, ohne Kopf des Kalenders | 2622 | 2244 |

Endstand im gedrosselten Browser (390 px, 1,6 Mbit/s, 150 ms, CPU vierfach): Karten 2,63 → 2,05 s, erstes Cover zu sehen 2,76 → 2,18 s, zweites 2,75 → 2,60 s, alle im Bild 3,89 → 3,79 s, ganze Liste 5,48 → 5,29 s, Blockierzeit gleich, CLS 0. Lighthouse am selben Stand: 3084 → 2631 ms.

**Preis:** Wer im selben Moment, in dem die Karten kommen, auf „Filter“ tippt, wartet 0,5 statt 0,1 s. Ab dem Aufruf steht das Feld trotzdem früher da (2,86 statt 2,99 s). Danach gleich schnell.

**Falle: Was zwischen Zeichnen und erstem Cover anfragt, zählt.** Lud das zweite Cover sofort mit seiner Karte, sprang Lighthouse in etwa jedem vierten Lauf auf 3,5 s: Der Browser zeichnete das erste erst nach einer langen Aufgabe, da war das zweite schon geholt, samt neuer Verbindung. Seit das zweite wartet, lagen alle sieben Läufe zwischen 2619 und 2650 ms.

**Falle: Ein `<img>` ohne Quelle meldet `complete`.** Wartende Kacheln tragen `data-kachel-bild="wartet"`; `bildFertig` (`lib/bild-fertig.ts`) zählt sie nicht als geladen. Sonst liefen die vollen Dateien los, bevor das zweite Cover angefragt ist.

**Geprüft und verworfen**

| Idee | Wirkung |
|---|---|
| Zuerst `w185`, dann `w342` scharf | wie ein einzelnes Cover (2789 in Lighthouse), das zweite blieb dafür 1,4 s unscharf |
| Alle übrigen Cover zugleich nach dem ersten | zweites Cover 0,8 s später |

**Offen, über 2,5 s in Lighthouse.** Der Rest ist wieder das Start-Bündel. An den Artefakten nachgerechnet:

| Weiterer Schritt | Lighthouse | gedrosselter Browser |
|---|---|---|
| Kopfdatei im Seitenbau ohne Belege, Banner, Studios (20 → 12 KB) | allein keine Stufe | 65 ms früher |
| dazu 9 KB weniger Start-Bündel | rund 2500 | nicht gemessen |
| Vor dem ersten Cover nur 12 statt 60 Karten zeichnen | keine Stufe | 80 ms früher, 95 ms weniger Blockierzeit |

**Wächter:** `pipeline/check-datenbank-paket.ts` (Reihenfolge am echten Baustein), `check-kalender-paket.ts` (Filter und Kalenderkopf rutschen nicht ins Paket zurück), `check-kachel-bild.ts`, `check-datenbank-kopf.ts`; Mutanten `datenbank-paket.json`, `kachel-bild.json`.
