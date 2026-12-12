# Folgentitel: woher sie kommen, wo sie fehlen, welche Quelle die beste ist (04.10.2026; Stand und Regel „nur deutsch" ab 24.10.2026 unten)

Anlass: Daniel (04.10.2026) an Hana-Kimi S2: Auch nach dem aniSearch-Lauf fehlen „für viele Serien" die Folgentitel
(`anisearch.de/anime/21327,…/episodes` führt keine); er schlug Wikipedia vor und bat, Quellen zu suchen und die beste zu wählen.

## Messung (Datensatz vom 04.10.2026, `public/data/folgen/*.json`)

- 2.785 Bestandstitel, **1.768 mit Folgenliste**, davon 1.681 vollständig betitelt, 7 teilweise, 80 ohne jeden Titel.
- **1.097 Titel ohne Folgentitel — aber 692 davon sind Filme, 146 Specials, 162 OVAs, 52 ONAs.** Ein Film hat keine Folgentitel.
  **Echte Lücke: 43 TV-Serien (1,5 % des Bestands).** Davon sind rund 25 Serien der laufenden Saison 2026 bei Crunchyroll
  (Saga of Tanya S2, Ascendance of a Bookworm, Mushoku Tensei S3, Iruma-kun, Black Clover S2 …), dazu Prime-/Netflix-Serien
  und einige ältere TV-Titel (Cat's Eye, Koalabärchen, Gantz …). Ursache der Saison-Lücke: aniSearch trägt Titel erst ein, wenn
  Folgen gelaufen sind und jemand sie pflegt.

## Kandidaten

| Quelle | Sprache | Abdeckung für unsere Lücke | Kosten, Bedingungen | Urteil |
|---|---|---|---|---|
| **Crunchyroll, deutsche Fassung** (API, Sprache `de-DE`) | deutsch, **genau die Titel der Synchro** | alle Crunchyroll-Serien; die Antworten liegen schon archiviert (`data/crunchyroll-raw/*.de.json.gz`, 1.402 Dateien, in den ersten 300 tragen 3.071 von 3.072 Folgen einen `title`) | **keine zusätzlichen Abrufe**, dieselbe Antwort wie für die Synchro-Messung | **beste Quelle für die 2026er-Serien** |
| aniSearch (`/episodes`) | deutsch/englisch/japanisch | bleibt Hauptquelle (1.681 vollständige Listen) | im Takt-Budget | behalten; wo leer, springen die anderen ein |
| TMDB (`/tv/{id}/season/{n}`, `language=de`) | deutsch, wo Übersetzer waren; sonst Platzhalter „Folge N" | `data/tmdb-folgen.json`: 858 Einträge, 740 mit ≥ 50 % echten Titeln; für die 43 Lücken **14** mit echten Titeln | kostenlos nur nicht kommerziell, Attribution Pflicht, Cache höchstens 6 Monate | **Rückfall** (Platzhalter „Folge N" nie übernehmen) |
| Erweiterungs-Meldungen (D1 `prime_folge.titel`) | deutsch, wie im Dienst | Prime, Netflix, Disney+ — nur, was Daniel geöffnet hat | liegt im Worker, nicht im Repo | später für Prime/Netflix-Lücken, nicht für die Fläche |
| Wikipedia (de), „Episodenliste" | deutsch (Fernsehtitel), mit Datum | in `de.wikipedia.org` tragen **rund 54 Anime-Seiten** eine Liste (Kategorie „Liste (Anime)" 54, Titelsuche 54); heute 7 genutzt | frei (CC BY-SA, Quellenangabe) | **richtig, aber schmal:** nur Langläufer (One Piece, Conan, Naruto …) und Fernsehtitel; für die Saison-Lücke nutzlos |
| AniList (`streamingEpisodes`; AniList-Feld, fremde Schnittstelle; im Code nicht gefunden, Stand 12.12.2026) | englisch | alle | Nutzungsbedingungen (siehe `quellen.md`) | keine deutschen Titel — ungeeignet |
| TheTVDB, fernsehserien.de, AniDB | deutsch | gut | TheTVDB Lizenz, fernsehserien.de untersagt Abruf, AniDB sperrt schnell | nicht verwenden |

## Entscheidung

**Primär bleibt aniSearch; wo es keinen Titel hat, kommt der deutsche Titel aus Crunchyroll (aus den bereits archivierten API-Antworten),
danach TMDB (nur echte Titel), Wikipedia nur für die Langläufer, für die es eine Liste gibt.** Wikipedia ist nicht die beste Quelle: Es gibt
dort nur rund 54 Anime-Listen gegenüber 43 Lücken, die zu 60 % Crunchyroll-Serien der laufenden Saison sind.

## Langläufer ohne Folgenzahl (24.10.2026)

`tmdbFolgentitel` übernimmt auch Titel **ohne** `episodes` (Shin-chan, Beyblade X), wenn die Staffeln ab 1 hintereinander gelegt die durchgehende Nummerierung ergeben: unsere Nummern genau 1 bis N, N = Summe aller TMDB-Staffeln (Staffel 0 zählt nicht), Staffel- und Folgennummern lückenlos, Staffel 1 beginnt im Beginnjahr, erste Sendetage streng aufsteigend. Sonst keine Titel.

**Reihenfolge:** Ohne Folgenzahl fehlt die Gegenprobe, dass TMDB-Nr. n unsere Nr. n ist (Anthologie Halo Legends: TMDB-Nr. 1 „Die Ursprünge“, unsere Nr. 1 „Der Babysitter“). Darum prüfen die bei uns schon vorhandenen Titel (aniSearch, Crunchyroll, Kitsu) die Nummern: Gleicht einer dem TMDB-Titel (deutsch oder englisch) einer **anderen** Nummer statt der eigenen, gibt es nichts, und mindestens die Hälfte der vorhandenen Titel muss der eigenen Nummer gleichen (Name gleich oder enthalten, oder die Hälfte der Wörter ab vier Buchstaben gemeinsam und dieselben Zahlen). Eine bloß andere Übersetzung zählt nicht als Widerspruch, belegt die Reihenfolge aber auch nicht. **Grenze:** Hat eine Serie gar keinen vorhandenen Titel in dem Bereich, gibt es keinen Vergleich; dann gilt allein die Staffelrechnung. Sie liegt falsch, wenn TMDB die Staffeln in anderer Reihenfolge als die Sendung führt und Summe, Beginnjahr und Sendetage trotzdem passen (Anthologien); bei einem Langläufer mit Dutzenden vorhandener Titel (Shin-chan im Stand von #1944: 66 von 1.092 Nummern) würde eine solche Abweichung am Vergleich scheitern.

Gegenprobe (Stand `bf4f3df0b`, 24.10.2026, `npx tsx tools/tmdb-ohne-zahl-bilanz.ts bf4f3df0b`): an allen 871 Titeln mit Eintrag und Folgenzahl, Folgenzahl weggelassen, vorhandene Titel aus der Folgendatei: alte Regel gibt bei 513 Titeln etwas, neue bei 333; 333 identisch, 0 abweichend, 180 strenger (davon 22 vom Vergleich der vorhandenen Titel abgewiesen, u. a. Halo Legends 6867; mehrere sind bloß anders übersetzt oder haben denselben Titel zweimal in der Serie), 0 neu. Die Messung ist nicht unabhängig, weil die Folgendatei Titel enthält, die die alte Regel selbst gesetzt hat.

Wirkung erst, wenn `data/tmdb-folgen.json` Einträge für diese Titel hat (Abruf: #1948).

## Umsetzung

- **Stufe 1 gebaut am 04.10.2026** (`pipeline/bau/folgentitel-cr.ts`, eingebunden in `folgen-dateien.ts`): Titel je Folgennummer über die `guid` der deutschen Folge (`crunchyroll-dub.json`) und die `versions`
  der archivierten Antwort; nur für Titel mit **eigenem** Crunchyroll-Weg, eindeutigen Nummern und höchstens so vielen wie die Folgenzahl (wie die Synchro-Bereiche). aniSearch-Titel bleiben;
  Platzhalter („Episode 1") fallen weg; fehlt die Liste ganz, entsteht sie aus Crunchyroll. **Gemessen an den echten Daten: 6 der 43 TV-Lücken** (Ascendance of a Bookworm, Black Torch,
  Inept Villainess, Jaadugar, Das Band der Unterwelt, Tomb Raider King nach Platzhalterfilter vermutlich nicht), weitere 21 Titel mit teilweise leeren Listen.
- **Stufe 1b gebaut am 01.11.2026 (`folgentitel-cr-geteilt.ts`, Abschnitt unten):** Serien, die sich **mehrere Staffeln einen Crunchyroll-Weg teilen** (`sharedWith`: Mushoku Tensei, Iruma-kun, Black Clover …), brauchen die Staffelzuordnung: Die Titel stehen
  in der Antwort je Staffel (`episodes[staffelId]`), die Zuordnung Staffel ↔ Bestandstitel liegt in `bau/09-4`; dort sollte das Ergebnis je Staffel bleiben, statt es hier neu zu raten.
- **Offen — Stufe 2:** TMDB als dritte Stufe (nur echte Titel, 14 der 43 Lücken), danach Wikipedia für Langläufer.

## Stand und Regel „nur deutsch" (24.10.2026)

Der Stand vom 04.10. oben ist überholt: Stufe 2 (TMDB, `folgentitel-tmdb.ts`) und Kitsu (`folgentitel-kitsu.ts`, nur noch Folgenlängen) sind gebaut; Stufe 1b ist offen geblieben.

- **Regel (Daniel, F57, 24.10.2026: „nur deutsche, so schnell wie möglich die deutschen folgentitel nachholen, aktuellen bestand einmal komplett beheben"):** Eine Zeile der Folgendatei trägt den deutschen Titel (`de`: aniSearch, Crunchyroll de-DE, TMDB de) oder gar keinen. Der frühere Rückfall `de ?? en ?? ja` ist abgeschaltet (`folgentitel-zeilen.ts`, `folgenZeilen`); Kitsu liefert keine Titel mehr; ein Crunchyroll-/TMDB-Titel, der dem englischen oder japanischen aniSearch-Titel der Folge gleicht, gilt nicht als deutsch (`mitCrTiteln`). Die Oberfläche zeigt eine Folge ohne Titel als „—" (alle leer: „Die Folgentitel liegen noch nicht vor.").
- **Wirkung am Bestand (Bau vom 24.10.2026, 41.597 Folgen in 1.807 Dateien):** Rückfälle aus aniSearch 4.081 → 0; Folgen mit Titel 40.932 → 36.747, leere Folgen 665 → 4.850. Wächter: `check:logic` (Fälle „Nur deutsch") und `check:bestand` (`pipeline/check-folgentitel-sprache-bestand.ts`, zählt Zeilen, deren Titel dem en/ja der aniSearch-Folge gleicht, wo diese keinen deutschen Titel hat; muss 0 sein).
- **Erreichbare Obergrenze:** Von ≈ 4.861 Lückenfolgen liegen 3.210 in Folgen ohne belegte deutsche Synchro (kein deutscher Titel zu erwarten), nur **1.651 in 78 Titeln** in belegt deutschen Folgen. Nur diese sind noch zu füllen (Bericht `daniel-zum-abarbeiten/berichte/2026-10/folgentitel-deutsch-2026-10-24.md`).
- **Rechtslage der Alternativen:** JustWatch: Nutzungsbedingungen verbieten „data mining, robots, scraping or similar data gathering" (trotz offener robots.txt) — nicht verwenden. Wunschliste (`wunschliste.de`): Impressum erlaubt Vervielfältigung nur „mit schriftlicher Genehmigung" — nicht ohne Genehmigung. Erweiterungs-Meldungen decken 0 % der Lücke. Offen als eigener Schritt: TMDB auf die 294 Lückentitel ausdehnen (PR 1938 für laufende Serien).
- **Vorschlag, nicht umgesetzt:** Noch nicht erschienene Folgen (Marronniers: 16 von 19 leeren) gar nicht erst in die Dateien aufnehmen.
- **Lücke des Wächters (Stand 24.10.2026, Folgeschritt):** `check-folgentitel-sprache-bestand.ts` fängt nur Titel, die dem aniSearch-`en`/`ja` exakt gleichen. Gemessen am Bestand (36.747 Titel vor dem Platzhalterfilter): 3 sichere englische Zeilen ohne diese Gleichheit (116673 Folge 1 und 2, 395 Folge 10), 30 Zeilen gleich einem Kitsu-Titel (27 davon in 13185, Transformers-Kurzwörter, wohl legitim), 744 gleich dem TMDB-`en` (überwiegend Lehnwörter, nicht einzeln geprüft). Platzhalter („Ohne Titel", „Untitled", „Folge N", „Episode N") stehen nicht mehr in den Dateien (`istPlatzhalter`); Flowers of Evil (16201) trug 13× „Ohne Titel" aus Crunchyroll.
- **Folgeauftrag (offen, 25.10.2026):** Der Wächter soll englische Titel auch ohne exakte Gleichheit mit aniSearch-`en` erkennen (`mitCrTiteln` vergleicht exakt): die 3 sicheren Zeilen (116673 F1/F2, 395 F10) als Testfälle, die 30 Kitsu- und 744 TMDB-gleichen Zeilen stichprobenartig prüfen. Dazu 7 Folgendateien mit 34 doppelten Folgennummern (zwei aniSearch-Reihen in einer Datei). Steht in `stand.md` unter „Als Nächstes“.

## Laufende Serien: TMDB-Abruf nach 6 Tagen statt 30 (24.10.2026)

Anlass: „Die sieben Ritter des Königreichs der Marronniers" (AniList 212799) hatte 4 Folgen, aber nur Folge 1 einen Titel; `data/tmdb-folgen.json` war am 12.10. geholt (Folgen 2–3 dort „Folge N"), der nächste Abruf wäre erst nach 30 Tagen gekommen (ebenso Overgeared 212888).

- `pipeline/lib/tmdb-folgen-auswahl.ts` (`waehleFaellige`, geprüft von `check-tmdb-folgen-auswahl.ts`): Ein Eintrag ist zusätzlich fällig, wenn der Abruf mindestens 6 Tage alt ist (6 statt 7, damit ein einen Tag früher startender Wochenlauf ihn nicht um eine Woche verschiebt; Prüfer 1938) und eine Folge der Staffeln ab 1 mit TMDB-Datum in den letzten 21 Tagen (bis heute) keinen echten Titel trägt (leer, Platzhalter nach `PLATZHALTER` aus `bau/folgentitel-tmdb.ts`, oder gleich dem englischen). Diese Titel stehen vor den übrigen, damit sie unter `--limit 300` nicht hinter den 30-Tage-Fälligen verhungern.
- Das 21-Tage-Fenster ist nötig: ohne es wären 368 von 817 Kandidaten jede Woche fällig (alte Serien, deren Titel bei TMDB dauerhaft englisch sind). Mit Fenster, Stand 24.10.2026: Wochenlauf hätte vorher 11, nachher 31 Titel fällig (20 frisch fällig); alle 20 liegen unter dem Limit 300. Die 30-Tage-Welle (803 am 07.11., alles am 06.10. geholt) übersteigt das Limit weiterhin; sie läuft über mehrere Wochenläufe aus.

## TMDB-Abruf für Lückentitel ohne Eintrag (24.10.2026, F57)

Anlass: Bericht `daniel-zum-abarbeiten/berichte/2026-10/folgentitel-deutsch-2026-10-24.md`: 252 der 339 Titel mit Titellücke hatten keinen Eintrag in `data/tmdb-folgen.json`, weil der Abruf nur Titel mit Anbieter (`streams`) nahm; 191 davon sind reine Heimvideo-Synchros ohne Anbieter, 126 haben keine `tmdbId` in `data/tmdb-titles.json` (die suchen wir hier nicht, das macht `data:tmdb`).

- `pipeline/lib/tmdb-folgen-luecke.ts` (`dubLuecke`, `waehleLuecke`, `waehleAbrufe`; geprüft von `check-tmdb-folgen-luecke.ts` und, mit dem echten Lauf gegen eine Kulisse, `check-tmdb-folgen-luecke-lauf.ts`): Lückentitel = Folgen im belegt deutschen Bereich (`de` der Folgendatei) mit leerem oder Platzhalter-Titel. Ohne Eintrag, mit `tmdbId`, keine Filme, mehr als 1 Folge, auch ohne Anbieter: sie stehen vor den regulär Fälligen, größte Lücke zuerst.
- Riegel: höchstens `LUECKE_LIMIT` = 128 Lückentitel je Lauf (900 Abrufe ÷ 7 je Titel; Ø 2,06 Staffeln je Eintrag, je Titel 1 Serien-Abruf plus deutsche und englische Liste je Staffel) und überall das bestehende `--limit`. TMDB-Grenze (developer.themoviedb.org/docs/rate-limiting, 24.10.2026): keine feste Quote mehr, Obergrenze ≈ 40 Anfragen/s, 429 beachten; der Abruf pausiert 120 ms (≈ 8/s).
- Probelauf: lokal `npx tsx pipeline/fetch-tmdb-folgen.ts --nur-luecke --limit 20` (braucht den TMDB-Schlüssel, in CI nicht erreichbar). In CI reicht `daten-auf-abruf.yml` nur `--limit` durch: `gh workflow run daten-auf-abruf.yml --repo derNamenloseDaniel/anime-kalender-de -f lauf=data:tmdb-folgen -f grenze=5` holt wegen der Reihenfolge (Lückentitel zuerst) genau die ersten 5 Lückentitel; ein Eingang `--nur-luecke` im Workflow gibt es nicht (nur zu ändern, wenn kein Sammler läuft).
- Gezählt (24.10.2026, Auswahl ohne Netz, `heute` = 24.10.): Stand main `545a8ff07` (Folgendateien noch mit englischem Rückfall): 56 Titel mit Dub-Lücke, davon Eintrag da 28, keine `tmdbId` 22, Film 3, neu abrufbar 3 (Edgerunners 2, Bleach TYBW, Tank Chair) mit 17 Lückenfolgen. Stand #1944 `f310f9fa6` (nur deutsche Titel): 84 / 44 / 30 / 5 Filme / 5 abrufbar mit 1.042 Lückenfolgen; dazu kommen Shin-chan 966 und Beyblade X 165159 (ohne `episodes`, holt der Abruf trotzdem). Auf main haben beide keine leere Lücke, weil Rückfalltitel die Lücke verdecken; die 1.042 gelten erst nach #1944.
- Riegel gilt auch mit `--nur-luecke` (höchstens 128, egal welches `--limit`).
- Fehlschläge: ein Abruf, der mit 5xx, 429, 403 oder Netzfehler scheitert, schreibt nichts; der Titel bleibt im nächsten Lauf dran. Nur die Antwort 404 auf den Serien-Abruf ist eine Auskunft (25.10.2026: AniList 195539 Edgerunners 2 → TMDB 326788 und 185874 BLEACH Kashin-tan → TMDB 333069 belegten bei `--limit 5` jeden Lauf zwei Plätze): sie schreibt einen Negativvermerk `{tmdbId, geprueft}` in `data/tmdb-folgen-404.json` (eigene Datei, damit kein Leser von `tmdb-folgen.json` eine leere Folgenliste sieht; Leser des vermerks: `waehleAbrufe`, `faelligeTitel` (`lib/tmdb-faellig.ts`) und `tools/tmdb-ohne-zahl-bilanz.ts`, das ihn als Lückengrund „TMDB 404“ getrennt zählt). Der Titel bleibt `--alter` Tage (Standard 30) draußen und ist am 30. Tag wieder dran; ein Vermerk zu einer anderen `tmdbId` zählt nicht, ein Erfolg räumt ihn ab (`lib/tmdb-folgen-404.ts`, geprüft von `check-tmdb-folgen-404.ts` und `check-tmdb-folgen-404-lauf.ts`). **Neusuche statt Parken (01.11.2026):** Der Titelabruf `data:tmdb` (`fetch-tmdb-titles.ts`) sucht jeden Titel, dessen Eintrag in `data/tmdb-titles.json` die vermerkte tote `tmdbId` trägt und seit dem Vermerktag nicht neu gesucht wurde, vor allen anderen neu (`neusucheFaellig`); ein Treffer ersetzt die Kennung (der Vermerk gilt dann nicht mehr), ohne Treffer bleibt der Eintrag (ein Fehltreffer löscht keine Zuordnung) und wird erst nach dem normalen Alter wieder gesucht (`check-tmdb-404-neusuche.ts`).
- Nur deutsche Titel: der Abruf schreibt wie bisher `titel` (de-DE) und `en`; ausgespielt wird im Bau nur, was `echterTitel` (`bau/folgentitel-tmdb.ts`) durchlässt, also weder leer noch „Folge N" noch gleich dem englischen Titel. Ein Lückentitel bekommt den Abruf einmal (kein Eintrag → Eintrag); danach gilt die Grundfrist nur, wenn er einen Anbieter hat.

## Lückenfolgen im deutschen Bereich schließen und halten (01.11.2026)

Anlass: Beyblade X trug ab Folge 66 keine Titel, obwohl `data/rtlplus-folgen.json` sie führt. Ursache: Keine Stufe las RTL+; der Rest „Lücke füllen“ aus dem Bericht vom 24.10. (Schritte 3 und 4) war nach dem Listenabgleich aus `stand.md` gefallen.
Gemessen mit Wegwerfskript auf dem Stand `public/data/folgen/*.json` vom 01.11.2026: 1.649 Folgen ohne Titel im deutschen Bereich in 86 Titeln (davon Shin-chan 962, Beyblade X 57); Nachbau der Stufen auf diesen Zeilen: 1.511 in 70 Titeln (ohne die neuen Stufen 1.619).

- **RTL+ (`folgentitel-rtlplus.ts`):** `nr` ist durchgezählt über alle Staffeln. Gilt nur, wenn mindestens drei vorhandene Titel auf RTL+-Nummern liegen und vier Fünftel gleichen (`folgentitel-abgleich.ts`); eine Staffel mit eigener Zählung ab 1 fällt so heraus. Beyblade X: Nummer 102 (Staffel 3 Folge 2) führt RTL+ nicht. **Der Abgleich nimmt nur deutsche Titel der Liste (`deutscheTitel`), nie den Rückfall auf englisch/japanisch (02.11.2026):** aniSearch führt für Beyblade X ab Folge 66 nur englische Titel; mit Rückfall verglich der Bau „Something Captivating“ mit „Etwas Fesselndes“ (74 von 121 gleich, „widerspricht“) und füllte nichts. Der Nachbau vom 01.11. lief auf `public/data/folgen/*.json` (nur deutsche Titel) und fand es nicht; der echte Eingang ist `data/anisearch-folgen.json` (aniSearch 18438: 150 Folgen, 65 deutsch → 120 nach der Stufe, ohne 83, 99, 102 und ab 124).
- **Crunchyroll, mehrere Staffeln je Verweis (`folgentitel-cr-geteilt.ts`):** genau eine Staffel mit lückenlosen Nummern (auch 25…36), erstem deutschen Tag im Beginnjahr, höchstens unserer Folgenzahl und derselben Staffelzahl im Namen wie unser Titel (Aoashi Staffel 1 und 2 starten beide 2026); nur wenn mindestens drei vorhandene Titel (vier Fünftel gleich) die Staffel inhaltlich belegen, sonst gibt es nichts (dann die Handliste). Nur Serienformate.
- **Handzuordnung (`data/folgentitel-hand.yaml`, `folgentitel-hand.ts`):** letzte Stufe, füllt nur Lücken; je Eintrag Fundstelle, Pflichtfelder und doppelte Folgen prüft `handFehler` (der Bau wirft). 50 Folgen: Disney Twisted-Wonderland 8 und Kishibe Rohan 4 aus TMDB, Urusei Yatsura S2 Folge 4 aus ADN, 37 aus Crunchyroll-Staffeln laufender Serien, für die aniSearch noch keine drei Titel zum Abgleich führt (sobald sie da sind, liefert die Stufe `folgentitel-cr-geteilt.ts` sie selbst).
- **Restliste mit Grund je Titel: `data/folgentitel-offen.json`** (Stand 01.11.2026: 70 Titel, 1.511 Folgen; Stand 11.11.2026: 67 Titel, siehe Abschnitt „Rest …“ unten). Die Zahl je Titel darf nur sinken: `lib/folgentitel-luecke-bestand.ts` (aus `check-folgentitel-sprache-bestand.ts`) meldet mehr Lücken, einen ungelisteten Titel, einen RTL+-Titel, der in der Datei fehlt, und eine zu hohe Liste als `⚠ WARNUNG`-Zeile. Rot nur bei fehlender Liste.
- **Verworfen:** Shin-chan (962): TMDB und aniSearch ordnen die Teilgeschichten ab Folge 2 in anderer Reihenfolge (bei 130 vorhandenen Titeln nur 2 gleich nach Sendedatum), ab Folge 131 hat TMDB nur „Folge N“; Pokémon Folge 161: aniSearch führt den TMDB-Titel schon unter 160; Halo Legends: Anthologie, Titel 5–8 nicht eindeutig.
- **ADN** (`data/adn-raw/*.json.gz`, Feld `name`) liefert deutsche Titel je Staffel mit Zählung ab der Reihe (Urusei Yatsura S2: 24…46); als Stufe nicht gebaut, weil nur ein Titel in der Lücke liegt (Super Cube trägt dort „Folge N“). Seit 04.12.2026 (PR 5838) liest `folgenListen` den ADN-Katalog (`data/adn-catalog.json`) trotzdem, aber nur als letzten Rückfall für die Nummer einer TV-Sendung, nicht als Titelstufe der Folgendateien (siehe `maengel.md`, „ADN-Folgentitel als letzter Rückfall“).

## Rest „kein TMDB-Eintrag“ und CR-Archiv (11.11.2026)

Auftrag: die 20 Titel „kein TMDB-Eintrag (Abruf ausstehend …)“ und die 10 „CR-Archiv“-Titel einzeln klären (Suche `search/tv` und Staffeln am 11.11.2026, Crunchyroll-Archiv `data/crunchyroll-raw`).

- **TMDB kennt 14 der 15 Seriensuchen**, aber meist ohne deutsche Titel: Staffel 2 von Swordgai, B: The Beginning, Promised Neverland, Hero Mask, Larva Island, Yakuza Goes Hausmann und Tokyo Revengers (ab Folge 51) tragen nur „Folge N“. Eine gemeinsame `tmdbId` bringt dort nichts und würde Handlung und Anbieterwege der Hauptserie an die Fortsetzung hängen (`tmdb-hauptserie.ts`); darum keine Kennung ergänzt.
- **Fortsetzungen, die TMDB in die erste Staffel durchzählt** (Bleach 41–50, Blue Box 26–37, Ramparts of Ice 15–28): `tmdbFolgentitel` verlangt eine Staffel mit unserer Folgenzahl und kann sie nicht nehmen; hier stehen die deutschen Titel einzeln in `data/folgentitel-hand.yaml` (Starttag = erster Termin unseres Titels, Zahl der Folgen = unsere). Titel, die dem englischen gleichen („Stop and Go“), bleiben offen.
- **Yu-Gi-Oh! GX:** TMDB-Serie 12536 passt (Folge 1–155 gleichen unseren Titeln, 143 von 155 wortgleich), führt aber für 156–180 nur englische Titel.
- **Filme bei TMDB** (Free! Take Your Marks, Grisaia Phantom Trigger, Flavors of Youth, Ponoc Short Films 1, Sailor Moon Cosmos 1): Film, keine Folgenliste.
- **Crunchyroll-Archiv:** Psycho-Pass 3: First Inspector (3) und die vier Quintuplets-Specials (je 2 für „Absehbare Sommerferien“ und „Special 2“) sind über Name oder Jahr und Zahl eindeutig und stehen in der Handliste. Bei Tales of Wedding Rings 2 trägt Crunchyroll nur „Episode N“; Space Dandy, Code Geass Akito, Cells at Work Specials, Princess Principal Crown Handler, Blue Lock Nagi und Konosuba Bonus Stage haben dort keine zuordenbare Staffel (Grund je Titel in `data/folgentitel-offen.json`).

## TMDB-Suchfehler getrennt von „kein Treffer“ (26.11.2026)

`sucheBesten` (`pipeline/lib/tmdb-titel-lookup.ts`) verschluckte eine gescheiterte Suche (Netz, 5xx, 429) mit `warn` und `continue`; `lookup` speicherte danach `{ miss: true }`, ununterscheidbar von „TMDB kennt den Titel nicht“, und der Titel wartete 7 Tage. Jetzt trägt der Eintrag `suchfehler: true`, wenn mindestens eine Suche scheiterte und keine traf; `faelligeTitel` legt ihn im nächsten Lauf wieder vor. Wächter `check-tmdb-suchfehler.ts`. Stand 26.11.2026: 18 Titel mit 133 Dub-Lückenfolgen ohne `tmdbId` (Messung an `public/data`, Liste im PR); alle `miss`-Einträge stammen aus der Zeit vor dem Vermerk, ob ein Suchfehler darunter ist, zeigt erst der nächste Lauf.

## Was TMDB an den 273 offenen Folgentiteln schließen kann (09.12.2026)

Messung am Stand `origin/zug` f2e3da49 (Register: `folgentitel` 273 offen, `banner` 1 offen), alle 136 Titel mit TMDB-Kennung und alle 99 Kurzserien frisch abgerufen (`tv/{id}`, `season/{n}` mit `language=de-DE` und `en-US`, Schlüssel aus env; nichts nach `data/cache/`). „Deutsch“ heißt hier `echterTitel`: nicht leer, kein „Folge N“, nicht gleich dem englischen Titel.

| Klasse | Titel | Grund |
|---|---|---|
| keine TMDB-Kennung | 89 | Namenssuche fand nichts (`miss`) oder Kurzserie nie gesucht; meist spätere Staffeln, 2026er-Ankündigungen ohne Folgen |
| TMDB hat nur englische oder leere Titel | 125 | z. B. Chibi Maruko-chan, Hamtaro, Macross: TMDB führt die Folgen, aber nicht auf Deutsch |
| TMDB hat Deutsches, keine fehlende Nummer sicher zuzuordnen | 42 | Folgenzahl oder Jahr weichen ab (Pokémon, Miraculous, Youkai Watch), Anthologien |
| teilweise gedeckt (Lücke bleibt) | 8 | TMDB kennt nur einen Teil der fehlenden Titel; 6 davon schon mit den alten Regeln, sobald der Wochenabruf frische Daten holt |
| **neu geschlossen** | **6** | Baki (2) 551, Bakugan Mechtanium Surge 10330, Nukitashi 174188, Strike Witches Operation Victory Arrow 20650, Manga Love Story 10009632, Oni 10020607 |
| Film bei TMDB / 404 | 3 | 4138; 185874, 195539 |

**Ursache der sechs:** `tmdbFolgentitel` verlangt Serienname, genau eine passende Staffel und mindestens sechs Folgen. Baki hat bei TMDB zwei Staffeln zu 24 Folgen im selben Jahr, Bakugan und Nukitashi heißen bei TMDB anders als bei uns, drei OVA/ONA haben 3 bis 4 Folgen. Neu (`bau/folgentitel-tmdb-gegenprobe.ts`, im Bau hinter den alten Wegen): (1) genau **eine** Staffel gleicher Länge und Jahr (±1) muss an mindestens 5 schon benannten Folgen zu 90 % dieselben Titel tragen, der Name zählt dann nicht; (2) Kurzserien (OVA, ONA, TV, 2 bis 5 Folgen) nehmen die eine TMDB-Staffel bei gleichem Namen, gleicher Länge und gleichem Jahr (±1). Gegenprobe an der Gesamtheit (alle Titel mit Folgenliste): 60 Titel, die der alte Bau ablehnt, nehmen die neuen Wege an; bei 52 ändert sich nichts (sie tragen schon alle Titel, die neuen Wege füllen nur Lücken), 8 gewinnen Titel, und alle 8 sind offene Mängel. Der Sammler holt Kurzserien mit (`tmdbFolgenNutzbar`), vorher kamen sie nur bei Dub-Lücke dran (10009632 hatte nie einen Eintrag).

**Offen bleibt:** Die 125 ohne deutschen Titel bei TMDB sind kein Bauproblem; sie schließen nur aniSearch, Crunchyroll, RTL+ oder `folgentitel-hand.yaml`. Fünf Einträge (918, 20657, 174188, 195153, 20905) stammen vom 28./29.08.2026 ohne `en` und tragen dem Bau nichts, obwohl der Wochenabruf sie zuerst wählen müsste (Auswahlsimulation: Plätze 38 bis 233 von 240); ob der Abruf in der Cloud sie erreicht, zeigt `data/tmdb-folgen.json` nach dem nächsten Lauf.

**Banner:** Der eine offene Titel (220622, Steel Ball Run 4th–6th, Netflix 2027) hat bei TMDB keinen Eintrag (Suche tv/movie mit vier Namen: nur „JoJo's Bizarre Adventure“ 45790). Handzeile `ohne: true` in `data/tmdb-von-hand.yaml`; die Regel `banner` nimmt ihn damit als Ausnahme `kein-banner-bekannt` (`check-folgentitel-gegenprobe.ts`, rot ohne die Zeile). Der Datenbau lief lokal nicht (`data/cache/` fehlt), die Zählung ändert der nächste Bau in der Cloud.

## Welche TMDB-Folgentitel den Abgleich bestehen — und welche nicht (09.12.2026, Prüferrunde 2 zu PR 6380)

Messung am Zweig `fix/tmdb-banner-folgentitel-0912` über **alle** Titel mit TMDB-Folgenliste: Bestand `data/tmdb-folgen.json` plus Frischabruf für die 42 Kurzserien ohne Eintrag und die 38 Einträge ohne `en` (`tv/{id}`, `season/{n}` in `de-DE` und `en-US`, Schlüssel aus env, nichts nach `data/cache/`). Als „schon benannte Folgen" (`vorhanden`) gelten zwei Grenzen: die aniSearch-Liste `data/anisearch-folgen.json` (so fängt der Bau an) und die gebaute Datei `public/data/folgen/<id>.json` (Obergrenze, enthält schon TMDB-Titel und bestätigt sich dadurch selbst).

### Jahrestoleranz ±1: in der Gegenprobe gedeckt, in der Kurzserie nicht

| Weg | Fälle, die **nur** durch ±1 angenommen werden | Entscheidung |
|---|---|---|
| `tmdbStaffelMitGegenprobe` | 1 (aniSearch-Grenze) bzw. 4 (Dateigrenze) | ±1 bleibt |
| `tmdbKurzeSerie` | 0 von 63 Kurzserien mit TMDB-Kennung; alle 9 angenommenen haben dasselbe Jahr | Toleranz auf 0 |

Der eine Fall mit aniSearch als Grundlage: **Monster Rancher** (13201, TMDB 15130). Unser Beginnjahr 2000, TMDB führt drei Staffeln (26 F/1999, 22 F/2000, 25 F/2001); nur die von 2001 hat unsere 25 Folgen — und trägt an **allen 25 Nummern** denselben deutschen Titel wie die aniSearch-Liste („Rückkehr", „Mocchis großes Ziel", „Kampf um Tiger" …). Dasselbe Werk, dasselbe Deutsch, ein Jahr Unterschied im TMDB-Datum.

Die drei weiteren Fälle der Dateigrenze — Shaolin Wuzang (102501, TMDB 58394, 2006 gegen 2007, 26 von 26 gleich), Es war einmal … Amerika (10004750, TMDB 5065, 1992 gegen 1991, 26 von 26; derselbe Titel steht schon im ±1-Kommentar von `tmdbFolgentitel`) und Miraculous Staffel 2 (10013153, TMDB 65334, 2017 gegen 2018, 15 von 15) — haben **keine** aniSearch-Folgenliste. Im Bau ist ihr `vorhanden` damit leer, die Gegenprobe läuft wegen `MIN_VERGLICHEN = 5` nicht an; ihre Titel kommen aus anderen Wegen. Kein Fall, in dem das ±1 eine sonst eindeutige Zuordnung verhindert (0 von allen).

### Abgleich je Ziel: vier von sechs bestehen

| Ziel | TMDB | Lücke | zweite Quelle | Abgleich | Ergebnis |
|---|---|---|---|---|---|
| 551 Baki (2) | 56425, S2 (24 F, 2001) | Nr 24 | aniSearch 1652 | 23 von 23 deutschen Titeln gleich; die gleich lange S1 desselben Jahres trägt andere | geschlossen (Nr 24 „Staatsfeind Nummer 1") |
| 10330 Bakugan: Mechtanium Surge | 34109, S4 (46 F, 2011) | 45, 46 | aniSearch 7042 | 42 von 42 deutsch gleich; Nr 45 „Der Anfang vom Ende" gegen aniSearch en „The Beginning of the End", Nr 46 „Das Ende" gegen „End of the Line" | geschlossen |
| 20650 Strike Witches: Operation Victory Arrow | 67020, S1 (3 F, 2014) | 1–3 | aniSearch 9092 (en/ja) | 3 von 3: „Saint-Trond's Thunder" → „Die Donner von Sint-Truiden", „Goddess of the Aegean Sea" → „Die Göttin der Ägäis", „Arnhem Bridge" → „Die Brücken von Arnheim" | geschlossen |
| 10020607 Oni | 201213, S1 (4 F, 2022) | 1–4 | en.wikipedia „Oni: Thunder God's Tale", aniSearch-Eintrag 20607 | 4 von 4 englische Titel gleich (Onari's Kushi Power, The Mighty Storm Gods, The Truth, The Demon Moon Rises), das TMDB-Deutsch ist deren Übersetzung an derselben Nummer; aniSearch bestätigt 4 Folgen, 21.10.2022, Netflix | geschlossen |
| 174188 Nukitashi | 244808, S1 (11 F, 2025) | Nr 9 | aniSearch 19045 | TMDB trägt „Keine Liebe, kein Sex" an Folge 9 **und** 11; englisch heißt die 9 „Ahh, Tying the Knot", bei aniSearch „んほぉ -絆-" | **bleibt offen** (Doppler-Riegel) |
| 10009632 Manga Love Story | 330593, S1 (3 F, 2014) | 1–3 | aniSearch-Eintrag 9632, de.wikipedia „Manga Love Story" | keine Folgentitel in einer zweiten Quelle; der deutsche TMDB-Text zu den drei Folgen **ist** die aniSearch-Beschreibung (Abruf `tv/330593?language=de-DE`), also keine unabhängige Bestätigung. Englisch führt TMDB nur „Episode 1" bis „Episode 3" | **bleibt offen** (Riegel „ohne echten englischen Titel") |

Beifang: **Burn the Witch** (116673) gewann durch die Kurzserie den Titel „If a lion could speak, we couldn't understand" — das ist der **englische** TMDB-Titel in anderer Groß-/Kleinschreibung. `echterTitel` vergleicht Zeichen für Zeichen und sah den Unterschied; jetzt vergleicht `nurEnglisch` über `tmdbName` (Schreibweise weg, dann genau) und der Titel bleibt draußen. Bei Pokémon Horizonte (158871) fallen damit englische Titel aus derselben Staffel weg.

Bilanz nach den drei Riegeln (aniSearch-Grenze): 57 Titel, die der alte Bau ablehnt, nehmen die neuen Wege an (48 Gegenprobe, 9 Kurzserie); **4 davon gewinnen Titel** (551 +1, 10330 +2, 20650 +3, 10020607 +4). Mit der Dateigrenze sind es 62 angenommene und 5 gewinnende: dazu Pokémon Horizonte (158871) mit +48 Nummern — in den Bau kommt das nicht, weil die aniSearch-Liste dort 122 Einträge hat, 33 davon ohne deutschen Titel, und die Quote damit auf 93 von 122 (76 %) unter die 90 % fällt.

### Wirkung auf die Abrufreihenfolge: keine Verdrängung

`LUECKE_LIMIT = 128` (`lib/tmdb-folgen-luecke.ts`), der Wochenlauf ruft mit `--limit 300` (`refresh-weekly.yml`). Von den 119 Kurzserien im Katalog haben 63 eine TMDB-Kennung und sind kein Film, 42 davon keinen Eintrag, und **23** haben eine offene Lücke und keinen gültigen 404-Vermerk — nur diese 23 sind Lückentitel (die Zahl 99 der ersten Fassung zählte Kurzserien ohne diese Bedingungen).

| Lauf | Lückentitel alt → neu | Gesamtwahl alt → neu | verdrängt |
|---|---|---|---|
| Tag 1 (09.12.2026) | 0 → 23 (Plätze 1 bis 23, Lücke 2 bis 5) | 240 → 263 | 0 |
| Tag 2 (nächster Wochenlauf, 16.12.2026) | 0 → 0 | 15 → 15 | 0 |

Beide Zahlen bleiben weit unter 128 und 300, darum verdrängt keine Kurzserie einen bisherigen Lückentitel. „Dauerhaft vorn" kann keine stehen: `waehleLuecke` nimmt nur Titel **ohne** Eintrag (`.filter((k) => !bestand[k.id])`); nach dem ersten Abruf hat die Kurzserie einen, auch wenn TMDB dort nur englische Titel führt. Ohne Anbieter kommt sie danach gar nicht wieder dran, mit Anbieter erst nach der Altersgrenze und dann hinter den Lückentiteln. Eine zusätzliche Sperre braucht es dafür nicht; vier Zusicherungen in `check-folgentitel-gegenprobe.ts` halten das Verhalten fest, ein Mutant („Lückentitel mit Eintrag kommen wieder vorn dran") fängt den Rückfall.

**Lehre für den nächsten Zuordnungsweg:** Ein neuer Weg wird je neu geschlossenem Ziel **inhaltlich** belegt (zwei Angaben gegen eine zweite Quelle), nicht nur gezählt; jede Toleranz (Jahr, Länge, Anteil) nennt die Fälle, die allein durch sie hereinkommen, sonst gilt 0. Fehlt der Beleg, bleibt die Lücke offen — über einen Riegel im Weg, nicht über eine Ausnahmeliste. Dieser Satz gehört als Punkt in `.claude/baum/daten/grundsaetze.md`; in diesem Lauf war die Regeldatei schreibgeschützt (Zustimmung fehlte), der Punkt ist also noch nachzutragen. Stand 11.12.2026: Der Punkt fehlt weiterhin (`git grep -n "inhaltlich" -- .claude/baum .claude/rules` findet nur K12 in `.claude/baum/pruefen/pruefer/k9o-k13.md`, nicht in `grundsaetze.md`); offen für den Dirigenten.

## Cloud-Lauf ohne Wikipedia und TMDB: 27 Mangeltitel geprüft, am 10.12. nichts belegbar (10.12.2026, Nachtrag 11.12.2026)

Auftrag „folgentitel-de-1112“ (geplanter Lauf, Basis `origin/zug`): `node tools/maengel.mjs --top 80`, Mangel `folgentitel`. Sichtbare Titel (laufend/Termin) mit dem Mangel sind nur 152677, 220622, 204650 (anderer Bauer); geprüft wurden die übrigen 27 (4073, 130253, 116786, 195153, 10020251, 733, 3823, 2108, 5155, 1941, 7956, 1719, 129610, 495, 210482, 10016744, 4938, 111314, 6771, 3044, 6262, 2789, 11177, 145850, 154147, 99643, 108972). Ohne Beleg blieben davon 26; 129610 ist inzwischen erledigt (siehe Nachtrag).

- **Netz:** `de.wikipedia.org` und `www.themoviedb.org` waren im Lauf vom 10.12.2026 in der Cloud-Umgebung gesperrt (DNS/Proxy 403); einen TMDB-Schlüssel hat die Umgebung nicht. Die einzigen erlaubten Quellen nach dem Kopf von `data/folgentitel-hand.yaml` waren damit nur die Abzüge im Repo.
- **`data/tmdb-folgen.json`:** für keinen der 27 ein echter deutscher Titel (nur „Folge N“ oder englisch). Fall 2108 (Rockman.EXE AXESS): TMDB 5653 „MegaMan NT Warrior“ führt Deutsch nur in Staffel 1 (42 von 56), AXESS = Staffel 2 (51 Folgen ab 04.10.2003) hat 0 deutsche Titel.
- **`data/wikipedia-folgen.json`, `data/rtlplus-folgen.json`, `data/crunchyroll-raw`, `data/kitsu-folgen.json`:** kein Eintrag mit deutschen Titeln zu diesen Kennungen (Kitsu nur englisch oder leer).
- **Falle `data/anisearch-folgen.json`:** Schlüssel ist die **aniSearch**-Kennung, nicht unsere. Eintrag 5155 („Weg des Lichtes“ …, 12 Folgen) ist ein anderes Werk; Genji (unser 5155) hat `anisearchId` 5043.
- **Nächster Schritt:** dieselben Titel in einem Lauf mit Wikipedia-Zugang oder per `claude-auftrag.yml` (TMDB-Schlüssel) prüfen; aussichtsreich nach Folgenzahl und deutscher Ausstrahlung sind Beyblade Burst Surge/QuadDrive (116786, 130253), Uzumaki (111314), Astro Boy (3044) und Little Lulu (3823).
- **Nachtrag 11.12.2026:** Sonic X Metarex Saga (129610) ist erledigt: Ein zweiter Lauf mit Netzzugang trug 26 deutsche Titel aus der de.wikipedia-Episodenliste (Staffel 3), gegengeprüft an TMDB 10926 Staffel 3, in `data/folgentitel-hand.yaml` ein (PR #6501).
- **Runde n133b (11.12.2026):** Die de.wikipedia-Suche (MediaWiki-API, `list=search`) fand für die übrigen Titel keine Episodenliste; die API drosselte aus der Cloud mit 429 (Abstand bis 12 s), vier Titel (2108, 733, 1719, 154147) blieben dadurch ungeprüft.
