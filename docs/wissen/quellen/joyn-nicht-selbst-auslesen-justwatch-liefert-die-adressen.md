## Joyn: nicht selbst auslesen — JustWatch liefert die Adressen (22.09.2026)

Anlass: Daniel fand Dragon Ball Super kostenlos bei Joyn (ProSieben-MAXX-Folgen 108–127 seit
03.09.2026) und bat, Joyn als Quelle für Verweise zu prüfen.

**Gemessen:**
- `www.joyn.de/robots.txt` sperrt nur `/suche` und `/play/`; Serienseiten sind erlaubt, und
  `sitemap.series.0.xml` führt rund 2.000 deutsche Serien. `api.joyn.de/robots.txt`: `Disallow: /`.
- Die Serienseite trägt je Folge Nummer, Staffel, Online-Datum (`airdate`), Ablaufdatum
  (`endsAt`) und Lizenz (`AVOD` kostenlos, `SVOD` Joyn Plus); `languages` ist leer.
- **Impressum, wörtlich:** „Eine Nutzung aller auf dieser Website … eingestellten Inhalte … für
  Text und Data Mining im Sinne des §44b UrhG bleibt ausdrücklich vorbehalten." Die AGB verbieten
  Rippen und geschäftliche Nutzung, nennen Crawler aber nicht.

**Entscheidung:** Kein eigener Abruf bei Joyn, aus demselben Grund wie bei der ARD Mediathek
(TDM-Vorbehalt). Neu bewerten nur mit einer Erlaubnis von Joyn.

**Der erlaubte Weg lag schon im Haus:** `data/justwatch-audio.json` nannte 81 Joyn-Adressen
(64 „Joyn" ADS, 17 „Joyn Plus" FLATRATE), im Datensatz standen 2. `providerToPlatform` machte
„Joyn" zur eigenen Plattform, und die JustWatch-Runden übersprangen solche Angebote, ohne dass
jemand einen Verweis anlegte. Seit dem 22.09.2026 legt `build.ts` sie an (38 Titel), mit der
Zugangsart aus JustWatch (`joynZugang`: TMDB kennt keine Werbefinanzierung).
Stichprobe 7 Seiten: 6 leben, Lizenz wie bei JustWatch; der Film „Ame & Yuki" lieferte 404
(räumt die Linkprüfung ab). Joyn zeigt oft nur ein rollendes Fenster (Frieren: 5 Folgen).
Was JustWatch nicht kennt (Dragon Ball Super), kommt über `verweise-von-hand.yaml`.

**Anbieter-Liste statt 28-Tage-Umlauf (04.11.2026, `pipeline/lib/jw-anbieterliste.ts`):** Neue Joyn-Angebote
kamen erst mit dem Umlauf von rund 3.100 Titeln (28-Tage-Frist, 2.170 Befunde älter als 14 Tage); die Liste
„Joyn + Animation“ (`packages:["jyn"]`, `genres:["ani"]`, 198 Titel) zeigte am 04.11. 21 Bestandstitel
(One Piece, Clannad, Hyouka …) ohne Joyn-Angebot im Befund. Jeder Lauf von `fetch-justwatch-audio.ts` (täglich
`data:justwatch-frisch`, montags der Wochenlauf) holt die Liste (2 Abrufe, höchstens 5) und zieht Titel, die sie
führt, deren Befund den Anbieter nicht kennt und mindestens 7 Tage alt ist, vor die Frist (`listenVorrang`).
Die Angebote selbst holt der übliche Titel-Abruf (Abruf über TMDB-Kennung, Pausen, Riegel `--limit 60`); bei
Joyn wird nichts abgerufen. Eine weitere Liste ist eine Zeile in `ANBIETERLISTEN` (`aktiv: false` bis zur
Messung). Fällt der Listenabruf aus, läuft der Abruf wie bisher nach Alter.

**Folge ab Sendeende, Yaiba: Samurai Legend (06.11.2026, Daniel von Hand):** Folge 2 lief am 06.11. ab 18:25 auf
ProSieben MAXX; die Joyn-Übersicht zeigte sie um 18:48 noch nicht im HTML, um 18:52 als „Folge vom 06.11.2026“. Das
bestätigt die Messung von Dragon Ball Super (Folge online ab Sendeende). Das sagt die Joyn-Pille des Titels (Link auf
die Joyn-Seite aus `streams`); die Terminzeile des MAXX-Termins wiederholt es nicht (ein „Danach auf Joyn“ dort war seit
06.11.2026 eine Dublette und stahl dem Sendernamen am Handy die Breite, am 10.11.2026 entfernt,
`pipeline/check-joyn-danach.ts`). Bewusst ohne Uhrzeit: der Slot (hier rund 25 Minuten) ist länger als `runtimeMin`, eine Zeit aus Beginn plus Laufzeit läge vor dem
Sendeende; die gerechneten Fenster (`fenster`, Beginn plus 25 Minuten) stehen an der Joyn-Pille.
