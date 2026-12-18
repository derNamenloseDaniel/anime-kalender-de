## PoC: Crunchyrolls Wochenprogramm gegen den Bestand (25.09.2026)

Leser: `pipeline/scrape-crunchyroll-woche.ts` (Playwright, weil Cloudflare `curl` nur 14 KB ohne Artikel gibt), Vergleich: `tools/crunchyroll-woche-poc.mjs`. Artikel „Wochenprogramm vom 21. bis 27. September", gelesen am 25.09.2026 gegen 22 Uhr.

- **51 Zeilen, 16 Synchro.** Zuordnung über die Serienkennung im Link, bei mehreren Titeln einer Kennung über die Staffelzahl im Artikeltitel: **16 von 16 eindeutig.**
- **11 der 16 tragen Folgen, die unser Bestand nicht kennt** — 6 davon Wochenfolgen dieser Woche (26./27.09.), die ohnehin anstehen; die wertvollen sind die drei nachgereichten Pakete mit eigenem Datum (Hana-Kimi S2 10–12 am 02.10., Polar Opposites S2 8–11 am 04.10., Mushoku Tensei S3 11–12 am 04.10.) und **Re:ZERO S4 Folge 14 am 23.09.**, die unser Kalenderabruf gar nicht geführt hat (Gegenprobe `data/crunchyroll-dub.json`, 21.09.: Synchro bei Folge 13 vom 09.09.).
- **Eine Zeile ist falsch:** Schleim S4 „Folge 22" am 25.09. Gegenprobe: Synchro-Folge 20 am 18.09. (Stand 19.09.), der Kalender nennt Folge 21 am 25.09. — das Wochenprogramm liegt eine Folge daneben. Es wird von Hand gepflegt.
- Die Wochentage stehen nicht in den `Column-N`-Kennungen (`Column-1` doppelt, Katalogtitel in `Column-15`), sondern als Überschrift in Dokumentreihenfolge. Synchro erkennt man an `deutschland-flagge.png`, OmU an `japan-flag.png`.
- `page.evaluate` unter `tsx` warf „__name is not defined": esbuild setzt in benannte Funktionen einen Helfer ein. Abhilfe: `page.addInitScript('window.__name = (f) => f')`.

**Folgerung für den Einbau:** Das Wochenprogramm darf **Termine in der Zukunft ergänzen**, aber keine gemessene Folge überstimmen, und eine Zeile, deren erste Folge nicht an unsere letzte gemessene anschließt, wird nicht übernommen, sondern gemeldet (der Schleim-Fall).

**Eingebaut am 25.09.2026 (Daniels „passt so" zur Regel).** `scrape-crunchyroll-woche.ts` läuft stündlich direkt hinter dem Kalenderabruf, entscheidet in `entscheiden()` und schreibt `uebernommen`, `abweichungen` und `ohneEintrag` nach `data/crunchyroll-woche.json`; der Bau hängt die übernommenen Folgen mit `wocheAnhaengen()` als Beobachtungen an den Kalendereintrag. Erster Lauf (lokal, 25.09.2026): 13 Folgen übernommen (Hana-Kimi S2 10–12, Polar Opposites S2 8–11, Mushoku S3 11–12, Iruma-kun S4 24, Jaadugar 7, 100 Girlfriends S3 34, Inept Villainess 9), 1 Abweichung als Vorfall (Ascendance of a Bookworm S4: Folge 21 am 26.09., der Kalender kennt zuletzt Folge 19 vom 12.09.), 1 ohne eindeutigen Eintrag (Das Band der Unterwelt). Zuordnung erst über den Titelschlüssel, dann über die Serienkennung, wenn sie genau einen Kalendereintrag trifft.

