## Wochenwache 20.10.2026: 34 neue Funde (DD-02, DD-11, DD-16, DD-19)

`npm run detektiv -- --nur DD-02,DD-11,DD-16,DD-19` (Bestand 20.10.2026); `--wache` meldete 34 Schlüssel.

| Klasse | Funde | Beurteilung | Folge |
|---|---|---|---|
| DD-16 Amazon-Suche statt Produktseite | 25 | echte Lücke: Handeinträge ohne `buyUrl` (Rückfall B-09) | 23 aus der Übersichtstabelle der Anime2You-Amazon-Artikel belegt (`tools/amazon-tabelle.mjs`, Name und Tag/Monat müssen passen; 2 davon neue Funde, 21 ältere); die übrigen 23 neuen brauchen einen Artikel, der die Ausgabe verlinkt (Prüfliste) |
| DD-16 kein Kaufweg | 3 | Eureka Seven, Isekai Onsen Paradise: neue automatische Meldungen, Artikel ohne Amazon-Link (Quelle fehlt); Dr. Stone: Dublette zu `dr-stone-science-future-part2` | Dublette: Artikel 1058419 als Quelle am Handeintrag, der Sammler markiert ihn beim nächsten Lauf als `alreadyCurated` |
| DD-02 Folgen über Titel | 2 | Fehlalarm: Concrete Revolutio (beide Staffeln, 24), Zexal S2+S3 (49 + 48 = 97 von 146 Folgen laut Anime2You) | in `detektiv-bekannt.json` |
| DD-11 „Premiere“ | 2 | Yu-Gi-Oh! Staffel 4 (Disney+): echter Fehler, Katalogaufnahme ohne `dateMeaning` — behoben; Venus Wars (2K-Remaster, Kino): Wiederaufführung, Sprachfassung belegt (Stand 01.11.2026: deutsche Synchronisation und OmU laut anime2you.de, Quelle am Eintrag) | Venus Wars in `detektiv-bekannt.json` (01.11.2026), Quellen in `kino-2026.yaml` |
| DD-19 Termin ohne Weg | 2 | Snowball Earth (Prime-Kanal Crunchyroll), Trinity Seven (Aniverse-Kanal): ein Weg entsteht nur aus einer Messung | in `detektiv-bekannt.json`, wie Kamisama Kiss (Stand 04.12.2026: Snowball Earth hat einen Prime-Weg, Trinity Seven seit #5822 von DD-19 ausgenommen) |

**Ursache der größten Klasse:** Der Bau setzt für jede Disc ohne `buyUrl` die Amazon-Suche ein (`05-releases.ts`); Anime2You verlinkt die Produktseiten aber in der Übersichtstabelle der Artikel, und die Handeinträge übernahmen sie nicht. `tools/amazon-tabelle.mjs` liest die Tabelle (Name und Termin müssen übereinstimmen, Sonderausgaben bleiben außen, der Partner-Tag fällt weg); `tools/amazon-tabelle.test.mjs` prüft auch, dass keine `buyUrl` der Handdateien eine Abfrage trägt.

**DD-16 am 01.11.2026:** 194 Discs: 113 EAN-Suche, 35 Namenssuche, 25 Produktseite, 3 anderer Shop, 18 ohne Link. Ursache der 18: Disc-Termine aus den News (`automatisch`) liefen nicht durch `discKaufUrl`; `kaufwegFuerDiscs` (Schritt 11-1, #2627) gibt ihnen EAN- oder Namenssuche (13 davon hätten eine eindeutige EAN). Rest mit Grund je Disc: `daniel-zum-abarbeiten/archiv/listen/2026-11/disc-kaufwege-ohne-beleg.md`.
