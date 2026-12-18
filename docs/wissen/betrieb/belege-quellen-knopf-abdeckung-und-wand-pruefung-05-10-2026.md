## Belege: Quellen-Knopf, Abdeckung und Wand-Prüfung (05.10.2026)

**Oberfläche:** Eine Meldung zeigt statt Hostnamen-Links einen Knopf „Quelle"/„Quellen" (mit ▣ „Beleg"/„Belege", wenn mindestens eine Quelle ein gesichertes Bild hat). Er öffnet das Beleg-Fenster
(`web/src/components/beleg-dialog.tsx`) mit einem Reiter je Quelle: Erklärung, Originaladresse, Bild mit „Zur Fundstelle". Der archivierte Text (`.txt.gz`) und das HTML bleiben **privat** (Daniel, 05.10.2026);
sie dienen Hash, Fundstelle und Nachweis, nicht der Anzeige.

**Abdeckung:** Gemessen 05.10.2026: nur 71 von 482 Meldungen hatten einen Beleg-Knopf. Ursachen: 177 Meldungen trugen nur eine nackte `quelle` (Folgen, „Neu auf Deutsch"), und die Lesung kannte nur Artikel zu offenen Terminen
auf sechs Domains. Jetzt macht `belegeFuerAlle` (`pipeline/lib/beleg-lesung.ts`, beim Schreiben von `news.json`) aus jeder Quelle einen Beleg mit Bild, wo eines gesichert ist; `belege-lesen.ts` liest auch die Adressen
der Meldungen (`adressenAusNews`) und Crunchyroll-Serienseiten, Tokyo-Revengers-Seite und Disney+-Pressebereich. aniSearch-Katalogseiten (`/anime/…`) bleiben draußen. **Offen:** Quellen ohne lesbare Seite
(ADN-Schnittstelle, TMDB) und ungeprüfte Domains (tv.de, Kinoheld, plus.rtl.de, Wikipedia, MOTN, Amazon, Netflix) — jede neue Domain erst nach Handprüfung auf Banner (`data/beleg-domains.json`).

**Wand-Prüfung:** Audit am 05.10.2026 über alle 85 gesicherten Bilder (Kontaktbögen): **3 zeigten eine Zustimmungswand** (alle Anime2You/contentpass, Altbestand vom 03.10. vor der Wand-Prüfung); der Text-Abgleich
auf Banner-Wörter fand sie nicht, weil sie nicht im Artikeltext stehen. Seitdem: `sperreEntfernen` (`pipeline/lib/cookie-banner.ts`) tastet das Fenster vor jedem Foto an einem Raster ab und entfernt alles Feste, Klebende,
Dialoghafte oder Einwilligungstext-Tragende über dem Artikel (dreimal); bleibt etwas, gibt es **kein Bild** (`'wand'`), der Lauf zählt es als Störung, und die Adresse verliert ihr Bild (`entzieheBild`, `qs: wand`).
Ein Bild trägt `qs: ok`, wenn es mit der Prüfung entstand; Altbestand ohne `qs` und Wände kommen in der Warteschlange zuerst wieder dran. `npm run check:beleg-wand` baut sieben Wandarten nach
(festes Banner, absolute Wand mit Abdunklung, Dialog, Wand im Artikel, Block vor dem Artikel, sich neu aufbauende Wand); `npm run check:belege` zählt geprüfte und ungeprüfte Bilder und wird rot bei Wänden oder bei seit
06.10.2026 gelesenen Bildern ohne `qs`. **Audit wiederholen:** Bilder über `/beleg?key=…` laden und als Kontaktbogen ansehen (Skript im Scratchpad der Sitzung vom 05.10.2026, Vorgehen: `data/beleg-lesungen.json` → je Lesung ein Bild).

### Nachtrag Belege, 05.10.2026 nachmittags: Stützstelle, Prüfdaten, Leer-Wächter

- **Das Bild zeigt die stützende Stelle** (`pipeline/lib/beleg-stelle.ts`): der kleinste Absatz, Listenpunkt oder die Tabellenzeile, die den Titel **und** einen Termin des Releases nennt (`8. August 2026`, `04.12.`); alle solchen Zeilen bis 3.600 px, die Fundstelle markiert die oberste. Vorher zeigte das Bild die ersten Absätze, das Datum stand oft weiter unten (Netflix-August, 25 Disc-Verschiebungen).
- **Prüfdaten im Beleg-Fenster:** „erstmals geprüft am", „zuletzt geprüft am", „Bild vom" (`erstGeprueftAm`, `zuletztGeprueftAm`, `bildAm` am Beleg, aus `belegeFuerAlle`).
- **Datumsprüfung beim Lesen:** Das Datum der Kopfzeile **mit Uhrzeit** (`kopfzeilenDatum`) muss zu Veröffentlicht/Aktualisiert laut Seitendaten passen, sonst `datumsabweichung` und roter Wachhund. Ein Datum im Fließtext („ab 16. April 2027") zählt nicht.
- **Leer-Wächter:** Eine einfarbige Aufnahme (Standardabweichung der Helligkeit < 6) wird nie gespeichert (`'leer'`). Anlass: Die Crunchyroll-**Serienseite** (Tomb Raider King) kam schwarz heraus — Sony-Banner und Nutzungsbedingungen, JS-Seite. Serienseiten und alte `/de/<name>`-Adressen sind deshalb **nicht** im Muster; für „Folge N auf Deutsch" bleibt der Original-Link, später die eigene Messung als Beleg.
- **Altbestand wird ersetzt, nicht ergänzt:** Verglichen wird nur gegen Lesungen mit `qs: ok` (alte wurden mit anderem Text gehasht). Gemessen 05.10.2026 nach der Lesung: 193 Adressen, 181 mit Wand-Prüfung, 12 Altbestand ohne (kommen nachts). Crunchyroll-News und ADN-News sind als Domains von Hand geprüft (Bilder angesehen).
- **Beobachtung:** Der Hash eines Anime2You-Artikels kann zwischen zwei Lesungen am selben Tag wechseln, obwohl der Text gleich ist (nachgeladene Einbettungen wie „Externer Inhalt"). Ein Fall (Cyberpunk: Edgerunners 2); tritt es wieder auf, den Hash aus dem bereinigten Text bilden.
