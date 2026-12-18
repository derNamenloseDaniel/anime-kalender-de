## Für 85 Titel ist „kein Anbieter bekannt" die Antwort, nicht die Lücke

**Nachgemessen am 06.11.2026: überholt für den größeren Teil, siehe „Streaming-Lücke: ein Weg verdrängt den anderen“ weiter unten** (316 Titel ohne jeden Weg, davon 190 ab 2000).

Am 12.09.2026 durchgemessen, weil die Aufgabenliste seit Tagen „Titel ohne
jeden Bezugsweg" führte. Von 2.771 Titeln haben **235** weder Stream noch
Kaufweg noch Termin. Aufgeschlüsselt:

| | Zahl | was dort steht |
|---|---|---|
| deutsche Erstausgabe aus aniSearch | 116 | „Auf Deutsch seit 08.01.2003 · Dybex" |
| belegte Sprechrollen, kein Weg | 34 | „Eine deutsche Fassung gab es — die Sprecher sind belegt" |
| gar nichts | **85** | „Kein Anbieter bekannt" |

**Vier Quellen dafür geprüft, alle vier verworfen — mit Grund, damit niemand
sie in drei Monaten erneut prüft:**

- **JustWatch** hat 232 der 235 bereits abgefragt und nichts gefunden.
- **aniSearchs `websites`** trägt bei 102 etwas — ausnahmslos japanische
  Studioseiten (Sunrise, Pierrot, Toei).
- **JPC** sperrt weder KI-Bots namentlich noch den Suchpfad (robots.txt
  geprüft), führt Anime-DVDs aber unter `poprock` ohne eigene Kategorie und
  **ohne EAN im Treffer**: „Sorcerer Hunters" liefert dort ein Jazz-Album „The
  Sorcerers". Ein Namensabgleich ohne eindeutigen Schlüssel erzeugt genau die
  Kauflinks, vor denen diese Akte warnt — und beim Preis wiegt ein Irrtum
  schwerer als beim Termin.
- **Anime News Network** führt EANs an Releases (1.576 der 2.119 archivierten
  Titel), aber **null deutsche Ausgaben**: Die Encyclopedia pflegt den
  englischsprachigen Markt. Und Sprecher hat es für diese Titel ebenfalls
  nicht — 2.119 von 2.120 Kennungen sind längst abgefragt, nur eine war nie
  dran. Die Warteschlange ist also nicht schuld.

**Was daraus folgt, ist eine Haltung, keine Aufgabe.** Diese 85 sind meist vor
2000 erschienen und liefen hier im Fernsehen; es gibt sie heute nirgends mehr
zu sehen oder zu kaufen. „Kein Anbieter bekannt" ist dafür die richtige
Auskunft — sie beendet das Suchen, statt es zu verlängern (dieselbe Aufgabe wie
bei `dub: undefined` gegen `dub: false`).

**Wieder aufgegriffen wird es, sobald je Titel eine EAN vorliegt.** Dann trägt
ein Shop-Abgleich, weil er nicht mehr über Namen laufen muss. Vorher nicht.

**Nachmessung 06.11.2026 (Stand `882589705`, `tools/bau-vergleich.mjs --katalog`, Basis gegen Disc-Fix):** Ohne jeden Weg
sind **322** von 2.927 Titeln, nicht 85 (die Tabelle oben ist der Stand vom 12.09.). Davon 123 von 166 reinen
aniSearch-Titeln (Kennung ab 10 Mio.): `extract-disc-ausgaben.ts` ordnete die archivierte Seite nur über
`anisearch.json` zu, und dort stehen reine Titel nie (0 von 166). Seit `seiteZuTitel` ordnet der Auszug sie über die
Kennung zu: 95 reine Titel bekommen ihre deutsche Disc (aniSearch-Artikel), ohne Weg bleiben 54 reine und 253 insgesamt.
Die 54 haben keine deutsche Disc-Ausgabe auf der Seite. Wächter: `check-disc-anisearch-bestand.ts` (Warnung, wenn eine
Seite eine deutsche Ausgabe nennt und `disc-ausgaben.json` den Titel nicht führt).
**Websites reiner Titel bewusst nicht eingespeist:** Die Abschnitte „Streams“ der Seiten (94 von 166 mit Adressen,
Netflix 29, Crunchyroll 25, Prime-Kanäle 14, YouTube 14 …) in `anisearch.json`-Form eingemischt, ergab im Bauvergleich
6 entfernte Netflix-Verweise anderer Titel (Regel „Folgen füllen den Anbieter“, `verweise-entfernt.json`) und 22
geänderte `sharedWith` bei AniList-Titeln, netto weniger Titel mit Weg (109 statt 112). Vor einem zweiten Anlauf die
Netflix-Zuteilung je Franchise klären (aniSearch nennt die Reihenadresse, nicht die Staffel).
