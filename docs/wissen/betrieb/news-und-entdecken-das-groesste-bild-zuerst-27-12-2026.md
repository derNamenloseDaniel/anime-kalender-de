## News und Entdecken: das größte Bild zuerst (27.12.2026, N119)

Befund: Nach den Kopfdateien ([Reiter starten aus kleinen Kopfdateien](reiter-starten-aus-kopfdateien-26-12-2026.md)) lagen live News bei 3,6 s und Entdecken bei 2,9 s (Lighthouse mobil, Median aus fünf Läufen). Das Ziel sind 2,5 s.

**Womit der LCP rechnet.** Der Graph der Simulation (in Lighthouse „Lantern“, lesbar aus den Artefakten eines Laufs mit `-G`) zeigt es Knoten für Knoten:

- Er zählt alles mit, was im echten Verlauf vor dem größten Bild angefragt war. News fragte mit dem vordersten Kinocover vierzehn weitere und rund fünfzig Listenbilder an: bis 1 s zusätzlich, je nach Lauf.
- Dateien einer Adresse laufen nacheinander durch eine Leitung, in Runden von 150 ms zu höchstens 30 KB. Darum springt der Wert in Stufen: Einige KB weniger bringen nichts oder gleich 150 ms.
- Das Start-Bündel (146 KB) kostet allein neun bis zehn Runden, also rund 1,4 s. Danach kommen nur noch ein bis zwei.

**Änderung**

- **Bilder:** Zuerst lädt das vorderste Kinocover, danach die übrigen und die Bilder der Liste (`NewsBilderFrei`). „Danach“ heißt eine Prüfung (200 ms) nach dem Laden (`gezeichnet` in `kachel-bild.ts`): Fertig geladen ist noch nicht gezeichnet, und in dieser Lücke fragte „Entdecken“ schon zwanzig Cover an.
- **Texte:** Beide laden nur ihre eigene Tafel (`i18n-spaet-news.ts`, `i18n-spaet-entdecken.ts`; je 2 statt 18 KB). `check-start-texte.ts` geht die Dateien des Pakets durch und ist rot, wenn ein Text fehlt.
- **Meldungen:** `news-kopf.json` trägt die Meldungen der letzten 14 Tage samt ihren Vorgängern (`newsFenster`), die Filme ohne Belege. `news.json` folgt mit dem vollen Datensatz oder auf „Ältere News“. Fällt sie aus, bleibt die Liste stehen.
- **Entdecken:** Duell, Vorschläge und Leinwand laden mit dem Pool (`schritte-lazy.ts`), nicht mit der Einleitung.

Wirkung (alter und neuer Bau im Wechsel, ausgeliefert wie live, Median aus fünf Läufen): News 3,52 → 2,78 s, Entdecken 2,78 → 2,62 s. Saison (2,32 s), Verpasst (2,17 s), Abo (2,32 s) und Kalender (0,98 s) blieben gleich.

**Geprüft und verworfen** (je gemessen):

| Idee | Wirkung |
|---|---|
| Einleitung ins HTML vorrendern | keine: Die Skripte sind im echten Verlauf vor dem Bild da und zählen weiter |
| Versionsprüfung und Manifest nach hinten | keine |
| Nur eins der zwei Mosaik-Cover vorladen | keine |

**Messen im Container**

- Der Proxy sperrt `static.cloudflareinsights.com` und `s4.anilist.co`. Ein gesperrter Zähler verfälscht: Lighthouse rechnet für ihn eine neue Verbindung ohne Antwort, der erste Bildaufbau steigt von 1,1 auf 1,6 s, der LCP um bis zu 0,5 s. Abhilfe: beide Hosts per `--host-resolver-rules` auf einen lokalen Platzhalter gleicher Größe legen, in jeder Vergleichsmessung.
- Ein einfacher lokaler Server antwortet ohne Verzögerung, die Bilder kommen dann nie zu früh. Erst mit HTTP/2, Brotli und den Antwortzeiten der Live-Seite (HTML 230 ms, Dateien 65 ms) stimmten lokale Basis und Live-Seite überein.

**Offen: das Start-Bündel.** Der Rest bis 2,5 s steckt dort. Der Kalender darin (`KalenderBereich` samt 39 Dateien) macht 16 KB aus. Mit 19 KB weniger kam die Simulation für Entdecken auf 2,50 s und für News auf 2,63 s. News braucht also zusätzlich eine kleinere erste Datei, etwa ohne die Belege der Meldungen (5 KB). Der Umbau berührt `AppBereiche.tsx`, `start-daten.ts` und das Vorlade-Skript und braucht ein eigenes Vorladen für den Kalender, sonst wird der langsamer. Von den Kennungen aller Patch Notes im News-Paket (905 Stück, rund 5 KB) zeigt der Dialog nur die der letzten 30 Tage.
