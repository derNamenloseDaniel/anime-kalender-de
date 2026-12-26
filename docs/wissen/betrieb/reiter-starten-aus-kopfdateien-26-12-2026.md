## Reiter starten aus kleinen Kopfdateien (26.12.2026)

Befund: `/saison/`, `/news/`, `/verpasst/`, `/entdecken/` warteten auf den vollen Datensatz (Kern, Releases, Termine: 505 KB), „Entdecken“ danach auf `titles.json` (878 KB). Eine Kopfdatei hatte die Saison schon, sie griff aber nur unter `#/saison`: Das Vorlade-Skript (`tools/vite-vorladen.ts`) las den Reiter nur aus der Raute und hielt jede echte Adresse für die Woche. Es holte `woche-kacheln.json` umsonst, die vollen Dateien erst nach dem Bündel. Die Messung `ladezeiten.yml` nimmt die echte Adresse, die Prüfungen nahmen die Raute.

- **Adresse:** Das Skript liest bei leerer Raute den Pfad, wie `parseHash`. Wächter: `check-ansicht-start.ts` fährt jeden Reiter mit Pfad und Raute.
- **Kopfdateien** (`shared/start-koepfe.ts`): `news-kopf.json` (Kinofilme, Ecchi-Titel mit Meldung; 12 KB), `entdecken-kopf.json` (24 Cover; 1 KB). Der Seitenbau schneidet sie aus der übersetzten Kopie (`ergaenzeStartKoepfe`), nicht der Datenbau: nichts einzuchecken, sie können nie abweichen und hängen an keinem Tag. `daten-adressen-pruefen.mjs` ist rot, wenn eine fehlt.
- **„Verpasst?“** braucht ohne Favoriten nur `meta.json`. Mit Favoriten steht der Kopf sofort, die Liste zeigt den Ladeplatz (`data.teil`), nie „nichts verpasst“.
- **Entdecken:** Die Einleitung steht vor dem Pool (`use-vorab.ts`); „Los“ davor wird gemerkt. Zuerst laden die zwei Cover, die am Handy ganz im Bild stehen, dann die übrigen und der Pool. Mit gemerkten Vorschlägen oder eingeschaltetem Ecchi gilt der alte Weg.
- **Ein Paket je Ansicht:** Vorher lud jede Seite News, Saison, „Verpasst?“, Abo und einen Teil des Panels (88 KB gzip), jetzt 18 bis 40 KB. Das Skript lädt es neben dem Bündel (`tools/vite-vorladen-pakete.ts`).
- **Falle Suspense:** Ein einmal gezeigter Platzhalter bleibt bei React mindestens 300 ms stehen, auch wenn das Paket längst da ist. `lazyMitRueckfall(…).vorab()` lädt vorab, `mitPaket` wartet mit den Daten höchstens 300 ms darauf: ein Zug statt zwei. Im ungedrosselten Verlauf halbierte das die Zeit bis zum Inhalt. Lighthouse rechnet die Wartezeit nicht mit, sie fällt nur dort auf.
- **Falle Ausschnitt:** Die App rechnet ihre Titelliste in jeder Ansicht über `data.titles`. Kurz-Titel ohne `streams` warfen dort, sichtbar nur in der Konsole. Kopfdateien tragen leere Listen.
- **Falle Lantern:** Kommt das größte Bild früher, zählen gleichzeitig geladene Bilder gegen es: Entdecken stieg in der Simulation von 2,9 auf 3,7 s, obwohl das Bild im Verlauf früher stand. Erst die Reihenfolge der Cover half.
- **Größe:** `dist/` 317 auf 323 MB. Das Skript steht in 4.500 Titelseiten; dort nimmt `ohneReiterListen` die Listen der Reiter heraus (sonst +16 MB).

**Messung** (Lighthouse mobil, Cloud-Container, alt und neu im Wechsel, Median aus drei Läufen; AniList-Cover gesperrt; live lagen die fünf Reiter vorher 8 bis 22 % niedriger):

| Seite | LCP s | CLS | KB |
|---|---|---|---|
| Kalender | 0,93 → 0,94 | 0,001 → 0,001 | 673 → 676 |
| Datenbank | 3,29 → 3,30 | 0,001 → 0,001 | 907 → 910 |
| Titel | 6,62 → 6,95 | 0,001 → 0,001 | 1698 → 1703 |
| Titelseite | 0,92 → 0,92 | 0 → 0 | 556 → 560 |
| Saison | 5,97 → 2,50 | 0,001 → 0,001 | 865 → 308 |
| Entdecken | 6,89 → 2,78 | 0,001 → 0,001 | 994 → 495 |
| News | 6,50 → 3,09 | 0,001 → 0,001 | 999 → 503 |
| Abo | 2,95 → 2,32 | 0,001 → 0,001 | 286 → 211 |
| Verpasst | 5,85 → 2,46 | 0,001 → 0,001 | 779 → 199 |

„Titel“ schwankt zwischen zwei Werten (6,5 und 7,3 s), je nachdem ob das Banner oder ein Cover der Liste das größte Bild wird; über zehn Läufe je Stand liegt das Mittel bei 6,99 und 6,97 s.

**Offen, über 2,5 s:** News: `news.json` (49 KB) trägt alle Monate, gezeigt werden 14 Tage (17 KB); dazu Dialoge der Patch Notes und Belege im Paket. Entdecken: Rechenzeit und Start-Bündel (146 KB gzip, darin der ganze Kalender). Titel (`#/datenbank?t=…`): wartet auf den vollen Datensatz; die Titelseite `/t/<ak>/` trägt ihre Startdaten schon, das Panel in der App könnte sie von dort lesen.
