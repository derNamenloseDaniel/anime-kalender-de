## Montags früh aus der Startdatei (28.12.2026)

Anlass: `woche-kacheln.json` trägt die Woche des letzten Bestandsbaus. Von Montag 0 Uhr Berliner Zeit bis zum ersten Bau mit Deploy passte sie nicht, der Kalender lud alle vollen Dateien. In jeder PR-Kette dieser Stunden waren dann Lighthouse „Kalender: bytes“ und `check:ansichten-kanten` (`tools/ladefehler-messen.mjs`, „Stehende Ansicht“) rot.

**Bauart**

- Der Seitenbau schneidet die Folgewoche aus `titles-core.json`, `releases.json` und `events.json` (`pipeline/lib/naechste-woche.ts`), mit denselben Funktionen wie der Datenbau, und teilt sie wie die laufende: `woche-start-naechste.json` ab Montag, höchstens 10 KB gzip, dazu `woche-rest-naechste.json`. `public/data` und der Datenbau bleiben unverändert.
- An jedem Tag, nicht nur sonntags: Steht die Auslieferung einmal still, trägt der letzte Stand trotzdem in die neue Woche. Und das Budget sieht beide Wochen bei jedem Bau.
- Skript im Kopf (`tools/vite-vorladen.ts`) und App (`wochenPaar` in `web/src/lib/data.ts`, Montag einkompiliert als `__NAECHSTE_WOCHE__`) wählen nach dem Berliner Tag des Besuchers. Geladen wird nur ein Paar. `tools/daten-adressen-pruefen.mjs` prüft am Bau, dass beide am selben Montag wechseln.
- `tools/start-budget.mjs` zählt die größere der beiden Wochen.

**Sonderfälle**

- Wechselt der Tag bei offener Seite, holt sie die vollen Dateien wie bisher, nicht noch eine Startdatei. Meist sind sie um Mitternacht längst da.
- Offline mit einem Besuch aus der Woche davor fehlt das neue Paar im Cache. Die App wartet dann nicht (Pausen 0 statt 4,6 s) und nimmt die vollen Dateien aus dem Cache.
- Ein Stand, der auch die Folgewoche nicht mehr kennt, startet wie vorher aus den vollen Dateien.

**Kommentare:** Die Quelltext-Kommentare aus `web/index.html` gingen an jeden Besucher (0,9 KB gzip). `ohneKommentare` nimmt sie beim Bau heraus, nur die Marken `social:` bleiben für `pipeline/build-share-pages.ts`.

**Messwerkzeuge an Montagen:** Wer die Dateien der Woche beim Namen nennt, muss beide Paare kennen (`tools/ansicht-gemeldet.mjs`, `dateienFuer` in `tools/cls-erstladen.mjs`), sonst wird er montags früh rot.
