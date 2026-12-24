## Fünf Routen ohne Lighthouse-Messung der Kette (19.12.2026, N-658)

**Stand 23.12.2026:** Die fünf Routen misst jetzt täglich der Live-Lauf, die PR-Kette nicht ([Reiter im Profil live](lighthouse-reiter-live-23-12-2026.md)). Das Folgende ist der Stand vom 19.12.

Die Kette misst vier Seiten (`SEITEN` in `tools/lighthouse-grenzen.mjs`: Kalender, Datenbank, Titel, Titelseite). `#/saison`, `#/entdecken`, `#/news`, `#/abo` und `#/verpasst` misst niemand, das Budget aus ZIELE.md (Handy, CPU 4×, LCP ≤ 2,5 s, CLS ≤ 0,1) gilt aber für alle.

**Messweise.** Gebauter `dist`, ohne Server mit festem Port (`tools/dist-http.mjs`), `lighthouse@13.6.0` mit Standardprofil mobil wie `tools/lighthouse-messen.mjs`, Auswertung mit `tools/lighthouse-urteil.mjs`, je 3 Läufe (Entdecken 5), Median (Spanne). Der Rechner war langsamer als die Läufer der Kette (benchmarkIndex 1300–2700): TBT ist nur im Verhältnis lesbar, der simulierte LCP hängt an den Bytes.

| Route | LCP simuliert ms | TBT ms | CLS | KB vor LCP | LCP-Element |
|---|---|---|---|---|---|
| `#/saison` | 5275 (5173–5721) | 1189 (410–1306) | 0,001 | 690 | Absatz im ersten Abschnitt |
| `#/entdecken` | 6050 (5816–8271) | 1521 (946–21004, ein Ausreißer) | 0,001 | 923 | Cover im Mosaik der Einleitung |
| `#/news` | 5744 (5654–5943) | 1060 (488–1185) | 0 | 903 | Cover in der ersten Kachel |
| `#/abo` | 5300 (5172–5447) | 883 (795–1109) | 0,001 | 640 | Absatz |
| `#/verpasst` | 5286 (5247–5321) | 927 (831–2022) | 0 | 640 | Absatz in der Fußzeile |
| Kalender (Vergleich) | 2349 (946–2364) | 951 (622–1063) | 0,001 | 272 | Überschrift |

**Befund.** Alle fünf liegen mit dem simulierten LCP bei 5,2–6,1 s, mehr als das Doppelte des Budgets; CLS ist überall in Ordnung. Der gemessene LCP liegt bei 1,0–1,7 s: Die Zahl hängt an den Bytes davor. Außer dem Kalender warten alle Routen in `App.tsx` auf den vollen Datensatz (`useStartdaten`: Kerndatei, Termine, Ereignisse, zusammen rund 475 KB gzip) und zeigen bis dahin nur das Wochen-Skelett (`StartGeruest`). Selbst `#/abo`, das nur `data.meta` liest, zeichnet erst danach. Der Kalender startet aus der kleinen Wochen-Datei und hat deshalb 272 KB vor dem LCP.

**Größte Überschreitung: Entdecken** (LCP 6,1 s, TBT am höchsten, 923 KB vor dem LCP). Dort kommt dazu, dass die Einleitung erst erscheint, wenn der Merkmalsraum steht (`ladeKontext` in `web/src/lib/empfehlung-daten.ts`, `baueKontext` in `shared/empfehlung-vektor.ts`). Das Profil (`tools/hauptthread-messen.mjs` mit Quellkarte, CPU 4×) zeigte `baueKontext` mit 291 ms Eigenzeit in einer Aufgabe, davon die Ähnlichkeitsmatrix fast alles.

**Fix.** `rechneAehnlichkeit` summiert nur über die Stellen, an denen ein Vektor nicht 0 ist (im Mittel 13 von 133), Ergebnis bitgleich (SHA der Matrix auf dem echten Bestand vorher und nachher gleich). Matrix in Node 50 → 17 ms, Eigenzeit im 4×-Profil 291 → rund 50 ms, TBT nach FCP im 4×-Lauf 290 → 220 und 412 → 312 ms (Median aus 7 Läufen, zwei Paare). Der Lighthouse-LCP bleibt bei etwa 6,1 s (Bytes), der TBT-Median bleibt in der Streuung (1521 → 1483 ms).

**Offen, größter Hebel.** Der LCP aller fünf Routen fällt erst, wenn sie nicht auf den vollen Datensatz warten: Abo, Quellen, Impressum, Datenschutz ohne `data` zeichnen, Saison, News und Verpasst aus kleinen Dateien starten. Aufnahme der fünf Routen in die Kettenmessung nur als Vorschlag (die Seitenliste gehört den Workflows).
