# Daten-Detektiv — Datensatz gegen sich selbst und gegen Zweitquellen (PoC, 08.10.2026)

**Was er tut.** `npm run detektiv` (= `tsx tools/daten-detektiv.ts`) liest `public/data/*` und die Zweitquellen
aus `data/` (`link-check.json`, `anisearch-dubs.json`, `anisearch-dub-ids.json`, `anisearch-folgen.json`,
`anisearch.json`, `justwatch-audio.json`, `motn-tonspur.json`, `crunchyroll-dub.json`, `dub-confirmed.yaml`,
`urteile.json`, `tmdb-poster.json`, `anisearch-cover.json`), prüft 25 Regeln und schreibt
`daniel-zum-abarbeiten/listen/daten-detektiv.md` (lesbar) und `.json` (vollständig, mit Delta zum vorigen Lauf;
bis 06.12.2026 lag beides direkt in `daniel-zum-abarbeiten/`).
Sortierung: **Hebel = Nutzerwirkung (1–3) × Sicherheit (1 − Fehlalarmquote der Handstichprobe)**, dann
Trefferzahl. Nur lesen, Exit 0, nicht in den Bau eingehängt. Module: `tools/daten-detektiv/`
(`laden.ts`, `regeln-termine.ts`, `regeln-titel.ts`, `regeln-quellen.ts`, `einstufung.ts`, `bericht.ts`; Stand 10.12.2026 zusätzlich `regel.ts`, `wache.ts`, `wache-lauf.ts`, Beleg `ls tools/daten-detektiv/`).

**Abgrenzung.** Die Wache (`delta-pruefen.mjs`) sieht Verluste zwischen zwei Ständen, die Invarianten
(`pipeline/lib/invarianten.ts`, PR 479) brechen den Bau bei innerem Widerspruch ab, `tools/daten-befund.mjs`
ist die alte Gegenprobe ohne Zweitquellen. Der Detektiv findet, was nur im Vergleich mit einer zweiten
Quelle oder über einen Zeitraum auffällt, und sagt je Regel, ob sie hart, weich oder gar nicht laufen soll.

## Zahlen vom 08.10.2026 (Datensatz-Stand 14:13 UTC, `--heute 2026-10-08`)

| Regel | Treffer / geprüft | Stichprobe von Hand | Hebel | Empfehlung |
|---|---|---|---|---|
| DD-24 Im Bestand ohne jeden Beleg (B-01) | 16 / 2.925 | 16/16 per Definition echt; Specials/OVAs älterer Serien | 3,0 | weich (Wache) |
| DD-06 Hinter dem Toggle, aber Quelle führt Synchro | 6 / 20.656 | 6/6: Handbeleg `dub: true` Prime (Our Last Crusade S2), aniSearch „d" (Scott Pilgrim hebt ab, Rick and Morty: The Anime, BeyWheelz, Titipo 2), JustWatch de-Ton (FMA 4-koma) | 3,0 | **hart** (Verlust der Kernaussage) |
| DD-01 Datum steigt nicht mit der Folge (B-05) | 1 / 642 | 1/1 Lycoris Recoil Folge 6 = 06.08.2022; TV-Sichtungen ausgenommen (Wiederholungen) | 3,0 | **hart** |
| DD-23 Widerlegt, aber Termine | 0 / 764 | — | 3,0 | hart |
| DD-02 Release-Folgen > Titel-Folgen | 7 / 564 | 6/7: 86 bei ADN 23 Folgen auf dem 11-Folgen-Titel, Wolf’s Rain 30/26, Clannad 25/23, Sankarea 13/12, Air Gear in `herkunft` erklärt | 2,6 | weich (hart ab Faktor 2; Bestand: `check-release-folgen-bestand.ts`) |
| DD-13 Film mit mehreren Folgen | 3 / 764 | 2/3: The Last und Boruto bei ProSieben MAXX „2 Folgen" = 2 Sendungen; Steel Ball Run ONA bekannte Ausnahme | 2,0 | **hart** (Film ⇒ `episodeCount ≤ 1`, außer `firstEpisodeNumber`/`herkunft`) |
| DD-16 Disc ohne Produktseite (B-09) | 157 / 160 | 138 Amazon-Suchen, 19 ohne Kaufweg | 2,0 | weich |
| DD-17 News-Meldung auf verschwundenem Release | 8 / 480 | 8/8: `adn-1423-s1-…` → `auto-116589-adn`, vier Disc-Slugs abgeschnitten (`…-2026-10-1`, `…vorbestimm`) | 2,0 | weich |
| DD-11 „Premiere" Jahre nach der aniSearch-Erstausgabe | 13 / 45 | 13/13: Disney+-Katalogaufnahmen aus `batch-2026.yaml` ohne `dateMeaning` (Yu-Gi-Oh! S4 — S2 und S3 tragen es schon —, Naruto S4, Naruto Shippuden S1, Black Clover S1 …), deutsche Fassung laut aniSearch seit 2003–2023 | 2,0 | weich; Bestand hart: `check-premiere-erstausgabe-bestand.ts` |
| DD-19 Termin ohne Weg zum Anbieter | 3 / 548 | 3/3: 86 bei ADN, Kamisama Kiss und Kotesashi-kun bei Prime — Termin, aber weder Stream noch `platformUrl` | 2,0 | weich; hart: `check-termin-ohne-weg-bestand.ts` |
| DD-07 Doppelte Werke | 1 / 23.581 | 1/1: Gantz 384 und Gantz 395 (2nd Stage) tragen beide aniSearch 585 — seit 10.12.2026 kein Treffer mehr: zwei Staffeln derselben Reihe (AniList SEQUEL, gleiche `franchiseId`) sind kein Doppel, aniSearch teilt nur die Kennung | 2,0 | weich (Wochenwache seit 10.12.2026) |
| DD-08 Ohne Weg, JustWatch kennt de-Ton | 4 / 387 | nicht gegengeprüft (JustWatch steht unter Anbieter-API) | 1,5 | weich |
| DD-10 „Läuft" ohne Lebenszeichen > 60 Tage | 0 / 37 | — | 1,5 | weich |
| DD-03 Weg 404 laut Link-Prüfung | 0 / 1.284 | 870 Wege (CR 672, ADN 139, YouTube 55) kennt `link-check.json` nicht; CR/ADN laufen über ihre Kataloge | 1,5 | weich — **17.11.2026:** zählt nur Nicht-Netflix-404 und vom Gate gewertete Netflix-404 (`ladeGewerteteBefunde`, wie Bau und Wächter); Rauschen steht im Regelnamen („n Netflix-404 als Rauschen nicht gezählt“). Wache 16.11. meldete 58 von 79 Funden falsch (Netflix-CI-404); am Bestand 49 → 0 |
| DD-12 Weg „deutsch", Zweitquelle „kein Deutsch" | 0 / 270 | 16 MotN-Widersprüche durch gemessene Urteile entschieden (Prüfhierarchie karte.md §10) | 1,5 | weich |
| DD-04, DD-14, DD-15, DD-20, DD-21, DD-05, DD-25 | 1 / 0 / 0 / 0 / 0 / 0 / 0 | DD-04 Thunder 3 (Beobachtung ab Folge 6, Termine tragen „≈"); DD-05: keine der 148 Cover-Lücken hat eine Zweitquelle; DD-25: keine der 158 Handlungs-Lücken | ≤ 1,0 | DD-14/15/21 hart (billig, nie falsch), DD-20 weich, Rest nein |
| DD-22 Folgenzahl AniList ≠ aniSearch-Liste | 29 / 1.979 | 5 geprüft, 0 Fehler bei uns (Wolf’s Rain 30 = 26 + OVA, Hamtaro 296 = Gesamtserie) | 0,6 | nein |
| DD-09 Wochentakt-Abweichung | 49 / 151 | Bündel/Pausen sind Normalfall | 0,5 | nein (Kennzahl) |
| DD-18 Weg-Felder | 29 / 2.154 | 3 Bereiche über der Folgenzahl echt (B-12), 26 `sharedWith` zählen Titel außerhalb des Bestands | 0,3 | nein |

**Top-Funde nach Hebel:** (1) sechs Titel mit belegter Synchro hinter dem Toggle (DD-06) — darunter ein
Handbeleg Daniels, die höchste Beweisstufe; (2) 86 bei ADN mit 23 Folgen auf dem 11-Folgen-Titel (DD-02/DD-19,
Plattform-Kennung = Franchise); (3) zwei Kinofilme als Zweiteiler aus zwei TV-Sendungen (DD-13); (4) 13
Disney+-Katalogaufnahmen als „Premiere" (DD-11); (5) acht News-Meldungen ohne gültigen Release-Slug (DD-17).

## Betrieb (umgesetzt 08.10.2026, PR „Funde des Daten-Detektivs")

- **Kennungen (12.10.2026):** `DD-nn` = Regel des Daten-Detektivs; die harten Bau-Invarianten dazu tragen dieselbe Nummer (DD-01 ist Regel und Invariante). `D-24` bis `D-27` sind reine Bau-Invarianten ohne Detektiv-Regel (`pipeline/lib/invarianten-geplant.ts`, `pipeline/lib/invarianten-kanal.ts`, Beschreibung in `quellen.md`); neue reine Invarianten zählen dort weiter.
- **Hart — Bau bricht ab:** DD-01, DD-13, DD-14, DD-21, DD-23 in `pipeline/lib/invarianten.ts` (an Releases und Terminen), DD-06 und DD-15 in
  `pipeline/lib/invarianten-auslieferung.ts` (an den geschriebenen Dateien; Aufruf `bau/auslieferung-pruefen.ts` aus `13-5-kerndateien.ts`).
  Gegenprobe je Regel in `pipeline/check-invarianten.ts` (Teil von `check:logic`), `--bestand` fährt sie über `public/data`. Festlegungen:
  DD-01 kennt eine Liste belegter Anbieterdaten (`DATUM_VOM_ANBIETER`, seit 11.11.2026 leer: Lycoris Recoil und Maid lösen es im Bestand nicht aus; Schlüssel Titelkennung:Plattform, nicht der Slug; `check-anbieter-eintraege-bestand.ts` in `check:bestand` meldet tote und zu weite Einträge); DD-13 gilt für Format
  `MOVIE` und Release-Typ Film, nicht für ein ONA mit falscher AniList-Zahl (Steel Ball Run); DD-06 nimmt den aniSearch-Zwilling im Hauptbestand,
  Handurteil „keine Synchro", künftigen Start und `nichtImBestand`-Handbelege aus. **Risiko:** Zwischen dem Dub-Schritt (`dub-ids`) und dem Eintrags-Schritt
  (`anisearch-eintraege`) kann eine neue `d`-Kennung kurz ohne Eintrag sein — ein Bau in dem Fenster bricht ab, bis der Eintrag geholt ist.
- **Hart — Kanal-Titel (D-25 bis D-27, `lib/invarianten-kanal.ts`, Aufruf `bau/kanal-fehler.ts`):** D-27 (12.10.2026) meldet einen Titel, dessen Prime-Weg auf einer Kanal-Adresse im vorigen Bestand stand und der jetzt keinen Prime-Weg mehr hat, ohne Spur (ein anderer Prime-Weg zählt als Ersatz: ein Ausgabenwechsel ist kein Verlust; der Kanal-Schlüssel gilt über `url` und `seite`). D-27 bleibt still, wo `bestandVorher()` leer ist: Nur `build.ts` merkt den Bestand (`merkeBestandVorher()`), `check-invarianten --bestand` und die Prüfskripte nicht. Vorher ist der Bestand beim Prozessstart (`lib/bestand-vorher.ts`: `titles.json` und `ohne-synchro.json`, vor dem Überschreiben geladen); eine Spur ist ein Abgang am Titel, ein Eintrag in `verweise-entfernt.json`, ein `available: false`-Beleg oder eine gemessen tote Adresse (`link-check.json`). Anlass: 16 Titel verloren ihren Prime-Weg, weil eine Amazon-Suche am Ende wegfiel; D-26 prüfte nur `verweise-entfernt.json` und blieb still.
- **Weich — Wochenwache:** `tools/wache-woechentlich.mjs` ruft `tools/daten-detektiv.ts --wache` (DD-02, DD-03, DD-07, DD-08, DD-10, DD-11, DD-12, DD-16, DD-17, DD-19, DD-20, DD-24) und meldet
  nur Schlüssel, die nicht in `data/detektiv-bekannt.json` stehen. Neue Funde: beheben oder mit `npx tsx tools/daten-detektiv.ts --bekannt-schreiben --neue-aufnehmen --grund "…" [--ablauf JJJJ-MM-TT] [--regel DD-02,DD-10] [--schluessel a,b]`
  bewusst aufnehmen; ohne `--neue-aufnehmen` wird die Datei nur kleiner. `--regel` (nur diese Regeln) und `--schluessel` (nur diese Schlüssel, beides zusammen = Schnittmenge) nehmen nur die gewählten neuen Funde auf, damit jede Regel ihren eigenen Grund bekommt; alle anderen neuen Funde bleiben offen, bestehende Einträge aller Regeln bleiben unverändert (anders als bei `--nur`); unbekannte Regeln oder Schlüssel und Filter ohne `--neue-aufnehmen` sind ein Fehler (Stand 04.12.2026). Die Datei enthält nur Fälle, die geprüft und als gegeben eingestuft sind; Format
  `{Regel: {Schlüssel: {grund, geprueft, ablauf}}}` (Stand 03.12.2026: 52 Schlüssel, 152 tote entfernt; Stand 10.12.2026: 69 Schlüssel, DD-02 9, DD-10 3, DD-16 38, DD-24 19, gemessen als Summe der Schlüssel aller Regeln in `data/detektiv-bekannt.json`; Ablauf Standard 90 Tage, offene Fehler 14 Tage). Echte Fehler gehören als Korrektur in `data/`, nicht hierher.
  Die Wochenwache meldet zusätzlich Mängel der Liste (`bekanntBefunde` in `tools/daten-detektiv/wache.ts`): tot (Schlüssel schlägt nicht mehr an), abgelaufen (Ablauf vor heute), unvollständig (ohne Grund oder Datum).
- **Nicht laufen lassen:** DD-04, DD-05, DD-09, DD-18, DD-22, DD-25 — Kennzahlen ohne Handlung oder Zählweise-Unterschiede.

## Funde und was daraus wurde (08.10.2026)

- **DD-06** — drei der sechs (BeyWheelz, Rick and Morty: The Anime, Titipo 2) standen mit ihrem aniSearch-Zwilling (`10 000 000 + aniSearch-Kennung`) längst im Hauptbestand:
  Fehlalarm, die Regel kennt den Zwilling jetzt. Fullmetal Alchemist 4-koma: JustWatch führt unter der Serie auch ihre Specials, de-Ton gehört der Hauptserie — JustWatch zählt
  für Specials nicht. Our Last Crusade S2: der Handbeleg trägt `nichtImBestand` und die Notiz „Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg"; Crunchyrolls Katalog führt die Staffel
  ohne de-DE, aniSearch nennt Deutsch ohne „vertont" — nicht geändert. **Echt: Scott Pilgrim hebt ab** — `fetch-anisearch-eintraege.ts` hielt jede von einem AniList-Titel getragene Kennung
  für bekannt, auch wenn der AniList-Titel nur im Katalog hinter dem Toggle lag; der Eintrag, aus dem der Hauptbestand-Titel entsteht, wurde nie geholt. Behoben (`durchAnilistBekannt`),
  vier Einträge nachgeholt (18828 `d`; 13018, 19993, 20477 `p`).
- **DD-02/DD-19, 86** — der Sammelartikel nannte 23 Folgen für ADN-Serie 1423 und hing sie samt Termin an Staffel 1 (11 Folgen); die automatischen Releases tragen immer eine `herkunft`,
  und damit entging die Zahl der Ergebnisprüfung (Faktor 2). Die ADN-Blöcke (`adn-1423-s1-20261008-…`) stehen in keiner der beiden ADN-Dateien mehr (`adn.json` vom 08.10. 04:10 UTC, `adn-catalog.json` vom 05.10.: Serie 1423 nicht darin; warum sie
  aus dem Kalender verschwand, ist nicht geklärt — der Katalogendpunkt liefert bekanntlich nur einen Teil der Serien). Jetzt zwei kuratierte Einträge unter den alten Slugs (11 + 12 = 23 laut ADN-Folgenliste, `firstEpisodeNumber: 12`),
  dazu `zeitplanAusVorschlag`: eine Zahl über `folgenzahlUeberWerk` wird nicht übernommen. Wolf’s Rain (ADN: 30 Folgen mit `vde`, AniList 26) und Sankarea (13 / 12) tragen die Zahl ihrer Quelle, nicht geändert.
  **Befund (08.10.2026 offen, behoben 03.12.2026, #5768): Clannad bei ADN** — Block „Staffel 1" (24 Folgen, Folge 24 „Tomoyo After") ist Clannad, Block „Staffel 2" (25, „Kyô After") After Story; `ordneBloeckeZuStaffeln`
  ordnet 24 → After Story (24) und 25 → Clannad (23): vertauscht, einschließlich der Adresse `…/655?s=2` am Titel Clannad. Ein Umbau der Zuordnung verändert alle ADN-Serien und braucht eigenen Commit mit Vorher/Nachher.
  **Behoben 03.12.2026 (#5768, nach `zug` gemergt):** `ordneNachPosition` (`pipeline/lib/adn.ts`, von `ordneBloeckeZuStaffeln` zuerst gefragt) ordnet die Blöcke 1:1 nach Position zu, wenn ihre Zahl der Staffelzahl gleicht und jede Blockgröße höchstens `max(2, 10 %)` von der Staffelfolgenzahl abweicht; sonst gilt die Summensuche wie zuvor. Zusicherung `pipeline/check-adn-staffeln.ts` (Clannad 24/25 gegen 23/24 ergibt Staffel 1 | 2, beide `unscharf`; Regression SAO). DD-02 führt Clannad am 04.12.2026 nicht mehr (`--nur DD-02`: 9 Treffer, ohne Clannad).
- **DD-13** — The Last und Boruto: zwei Sendungen am Abend und in der Nacht sind eine Wiederholung desselben Films. `releasesAusTvProgramm` zählt für `MOVIE` mit höchstens einer Folge nur die erste Sendung (die anderen stehen unter `sendungen`).
- **DD-11** — 13 Katalogaufnahmen (Disney+, ADN, Joyn, Prime) tragen jetzt `dateMeaning: available-from`; `CuratedEntry` kennt das Feld.
- **DD-17** — alle acht Meldungen sind `zurueckgezogen` (Verlauf, `lib/news-verlauf.ts`): das ist Absicht, keine Lücke. Die Regel zählt nur noch Meldungen, die weder abgelöst noch zurückgezogen sind.
  Bei 86 war „zurückgezogen" falsch (der Termin blieb), die zwei Meldungen zeigen wieder auf vorhandene Slugs.
- **DD-01** — Lycoris Recoil: Crunchyrolls Katalog datiert Folge 6 auf 06.08.2022 16:00 UTC, vor Folge 5; Quelle, kein Rechenfehler — als belegtes Anbieterdatum ausgenommen.
- **DD-19 (Rest)** — Hände weg, Kotesashi-kun und Kamisama Kiss (Prime/Aniverse-Kanal): Termin ohne Weg, ein Weg entsteht nur aus einer Messung; bleibt in `detektiv-bekannt.json`.
  **Stand 04.12.2026:** `--nur DD-19` meldet 0 von 610 Terminen. Kotesashi-kun (187331), Kamisama Kiss (14713) und Snowball Earth (196144) tragen heute einen Prime-Weg und `platformUrl` am Termin; Trinity Seven Heavens Library (103631) und Yandere Dark Elf (180829) haben weiter keinen Weg, die Regel nimmt Aniverse-Kanal-Termine mit belegter deutscher Fassung seit #5822 (03.12.2026) aus (`terminOhneWeg`, `tools/daten-detektiv/regeln-quellen.ts`). Der Schlüssel `auto-103631-primevideo` steht noch in `detektiv-bekannt.json`; `--wache` meldet ihn als „tot“ (#5825).

## Wochenwache 12.10.2026: 23 neue Funde der weichen Regeln

`npm run detektiv -- --nur DD-02,DD-08,DD-24,DD-16,DD-19` (Bestand 12.10.2026); `--wache` meldete 23 Schlüssel, die nicht in `data/detektiv-bekannt.json` standen.

- **DD-24 (10):** Fehlalarm bei dreien — Bastard!! (beide Staffeln) und Scott Pilgrim hebt ab tragen bei aniSearch `d` (vertont); das ist im Bau ein Beleg (`deutschLautAnisearch`), die Regel nannte es nur im Text und zählte sie trotzdem. **Regel geschärft:** `d` und `c` zählen als Beleg, `p` bleibt Treffer mit Vermerk „nur als geplant" (Gegenprobe in `check-detektiv-funde.ts`). Die übrigen sieben stehen im Hauptbestand, weil die Grundliste (`dubConfidence: low`, Quelle vermutlich MyDubList) sie führt und aniSearch Deutsch als geplant (`p`) nennt oder gar keinen Eintrag hat (Girls und Panzer Teil 5: Japan-Start 09.10.2026, Teil 4 läuft bei Prime/Aniverse; deutsche Fassung von Teil 5 ungeprüft). Gekennzeichnet als schwach, nichts gestrichen; in `detektiv-bekannt.json`.
- **DD-02 (2):** Kein Datenfehler. **Gantz** 26 Folgen auf der Prime-Seite: Anime2You nennt „26 (komplett)", der Handbeleg `dub-confirmed.yaml` (Amazon B0GZV7F9KK) „alle 26 Folgen geprüft" — Prime führt Gantz (13) und Gantz: Second Stage (13) als eine Serie. **Danganronpa** 14: Anime2You „14 (komplett)", AniList und aniSearch zählen 13 (aniSearch-Folgenliste 8222: 13 Einträge); die Zahl der Quelle bleibt, Nachprüfung auf der Liste für Daniel. Beide in `detektiv-bekannt.json`, wie Wolf’s Rain und Sankarea am 08.10.
- **DD-08 (2):** Kabaneri-Zusammenfassungsfilme (98662, 98663): JustWatch (17.09.2026) nennt Crunchyroll mit deutschem Ton (`/watch/GR0XPDJ0Y`, `/watch/GR790PW36`), Crunchyrolls Katalog (`cr-katalog-de.json`, 09.09.2026: 69 Filme, keiner davon Kabaneri; Serie GR24GX896 nur mit der Staffel 1) führt sie nicht. Prüfhierarchie: Katalog vor JustWatch, also kein Weg eingetragen; Klärung steht auf der Liste für Daniel. **Überholt am 13.10.2026:** Der Katalog-Abzug war unvollständig, beide Filme haben jetzt ihren Weg (siehe „Restfunde DD-08 … 13.10.2026“).
- **DD-16 (8):** Sechs Vorbestellungen 2026/27 mit Amazon-Suche als Kaufweg (Fate/stay night Heaven’s Feel ×3, Dr. Stone, Shield Hero, Apothekerin): der Artikel nennt keine Amazon-Seite, die Suche ist der dokumentierte Rückfall (138 am 08.10.). **Behoben:** Jujutsu Kaisen Film (`B0HMCFML35`) und Kaiju No. 8 Staffel 1 Steelbook (`B0HMCHK26Q`, vorher automatischer Eintrag ohne jeden Kaufweg, Slug unverändert) führen jetzt zur Produktseite, die der Anime2You-Artikel unter „Film auf Blu-ray“ bzw. „Staffel 1 im Steelbook“ verlinkt (ohne Partnerkennung).
- **DD-19 (1):** Dragon Ball Daima: Anime2You (25.09.2026) nennt als Stream „Prime Video, RTL+" (RTL+ auf dem Prime-Video-Channel), der Titel hat Wege zu RTL+ und TOGGO, aber keinen Prime-Weg; ein Weg entsteht nur aus einer Messung (Prime-Seiten werden nicht abgerufen). Bleibt bekannt, wie Kamisama Kiss. (Stand 04.12.2026: Dragon Ball Daima steht nicht mehr in der Bekannt-Liste und DD-19 meldet 0 Treffer, siehe „DD-19 (Rest)“.)
- Aus `detektiv-bekannt.json` fielen zwei erledigte Schlüssel (DD-08 8408, DD-19 auto-187331-primevideo).

### Restfunde DD-08 (Kabaneri-Filme) und DD-02 (Danganronpa), 13.10.2026

- **Kabaneri 98662/98663, Ursache:** Beide Filme trugen den Crunchyroll-Serienweg `…/series/GR24GX896/…` (`sharedWith: 3`, von der Serie geerbt). Er fällt erst am Ende von `schliesseWegeAb` weg (`entferneFremdeNachStaffeln`: die Serie hat nur Staffel 1 mit 12 Folgen = 21196). Bis dahin besetzte er den Crunchyroll-Platz, den die JustWatch-Runden (`11-2-justwatch.ts`: „nur Titel ohne Weg“, „kein zweiter Weg zur selben Plattform“) mit der Film-Adresse füllen — danach war nichts mehr zu füllen. Der Satz „Katalog vor JustWatch“ stimmte nicht: der Katalog widerspricht nicht, er kennt die Filme nur nicht im `movie_listing`-Abzug (69 Einträge). Crunchyrolls Schnittstelle führt sie sehr wohl (deutscher Katalog, 13.10.2026, `cms/objects`): `GR0XPDJ0Y` und `GR790PW36` sind Episoden der Filmlistings `GMTE00193059`/`GMTE00193060` („Kompilationsfilm …“), je mit einer Version `de-DE` (`GD9UV5DDX`, `GQJUGK77Q`), Abo.
- **Bau-Korrektur:** `fuelleWegeAusJustwatch` (`11-wege-abschluss.ts`) entfernt die Serien-Wege ohne Staffel schon vor der JustWatch-Ergänzung (am Ende läuft die Entfernung weiter); Zusicherung `pipeline/check-cr-film-wege.ts`. Die Schlüssel 98662/98663 stehen noch in `detektiv-bekannt.json` und können raus, sobald der Bestandsbau den Bestand ohne den Fund gebaut hat.
- **Danganronpa 14 statt 13:** Nicht aus unseren Daten klärbar. Die 14 steht nur im Anime2You-Artikel (Aniverse September 2026, „Staffel 1“, 14 Folgen); AniList, aniSearch (Folgenliste 8222), TMDB (Staffel 1) und alle aniSearch-Gesamtausgaben der FilmConfect (126624/126625: `enthalten … folgen: 13`) zählen 13, TMDB führt dazu 3 Specials (Staffel 0). Welche Folge Aniverse als vierzehnte zählt, steht nur auf der Anbieterseite (Prime/Aniverse; Abruf ausgeschlossen) — Handprobe auf der Prime-Seite von `B0CHK728W1` klärt es. Bis dahin bleibt die Zahl der Quelle am Release (wie bei Gantz).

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

## Grenzen

Keine Regel prüft gegen den Anbieter live; Zweitquellen sind die lokalen Abzüge aus `data/`, bis zu
drei Wochen alt (`link-check.json` 20.09.). `data/cache/` fehlt lokal — Regeln gegen AniList-Rohdaten
(Cover, Jahr) waren deshalb nicht möglich. Die Sicherheitswerte stammen aus einer Stichprobe von 1–7
Treffern je Regel und sind beim nächsten Lauf mit Daniels Urteil nachzuführen (`einstufung.ts`).

## Stitch! ~Best Friends Forever~ (8964): `folgen-vor-start` rot ist richtig, kein Fix möglich (Q6bc, 04.12.2026)

**Befund.** `pipeline/check-folgen-vor-start-bestand.ts` meldet im frischen Bau (Job 144900071677, Basis HEAD^1 ebenso) „Folgen 1–26 vor dem ersten Termin ohne Beleg“ für Titel 8964 (aniSearch 6271, Yuna & Stitch Staffel 3). Die Prüfung arbeitet wie gebaut (`pipeline/lib/folgen-vor-start.ts`: `folgenDavor` gegen `vereinteFolgen` der Handbelege `dubRanges`); die Zuordnung ist kein Logikfehler.

**Gemessen (Stand `origin/zug` 3f7386793a, nur Lesen):**
- `data/anisearch-folgen.json` Kennung 6271: 29 Folgen, Nr. 27 „Die falsche Yuna“, 28 „Der böse Klon“, 29 „Die Macht der Freundschaft“.
- `data/tv-programm.json`: 24 Disney-Channel-Sendungen „Yuna & Stitch“ (`titleId` dort noch 5027). Die ersten drei, 27.09.2026 14:50, 15:20 und 15:45, tragen genau diese drei Folgentitel; die 21 ab 04.10.2026 (Einmal begegnet, für immer Brüder … Stitch gegen Dr. van Hamsterdam Teil 2) sind Folge 1–25 von aniSearch 5037 (Titel 5027).
- Seit #5821 (Commit 028a11f5b5) führt die aniSearch-Liste statt der leeren TMDB-Platzhalterliste; der Titel-Abgleich ordnet die drei Sendungen vom 27.09. deshalb dem Titel 8964 zu, Start bei Folge 27. Davor hingen sie ohne Folgennummer ungenutzt am Programmbestand.
- `public/data/titles.json` und `releases.json` auf zug (Bau 00:26 UTC) kennen 8964 nicht; die rote Zeile entsteht erst im frischen Bau. Das Sammler-Archiv `data/cache/` fehlt lokal, den Bau konnte ich nicht nachfahren; `episodes` von 8964 ist deshalb nur aus dem Prüfergebnis (Start 27, Ende innerhalb der Folgenzahl) geschlossen, nicht gelesen.

**Warum nichts gebaut wurde.** (a) Die Zuordnung 27–29 stimmt mit den Titeln der Quelle überein. (c) Die Regel irrt hier nicht: Ob Folge 1–26 vor dem 27.09. deutsch liefen, steht in keiner lokalen Quelle (tv.de reicht nur bis 20.09. zurück und sperrt die Runner, siehe oben; fernsehserien.de ist tabu). (b) Ein Handbeleg (`dubRanges`) bräuchte eine erreichbare Quelle, die die Ausstrahlung der Folgen 1–26 zeigt; eine Websuche am 04.12.2026 fand keine (nur Hinweise, dass Staffel 3 in Japan bei Disney+ liegt). Vermutung, nicht belegt: Disney Channel zeigte Staffel 3 in den Wochen davor und schloss am 27.09. mit Folge 27–29 ab.

**Wirkung:** Die Quarantäne hält nur den Titel 8964 zurück (drei Termine am 27.09.2026, schon vergangen); sichtbar fehlt kein künftiger Termin. Die rote Zeile erbt jeder PR-Datenbau, bis ein Beleg vorliegt.

**Offen / nächster Schritt:** Ein Beleg für die Ausstrahlung von Folge 1–26 (zum Beispiel eine Disney-Channel-Programmseite oder Wayback-Kopie des Programms vor dem 20.09.) als `dubRanges`-Handbeleg unter dem Zweig `korrektur/…`, dann ist die Prüfung grün. Ohne Beleg bleibt sie rot oder Daniel entscheidet, ob der Titel 8964 dauerhaft zurückgestellt bleibt.

### Nachtrag 05.12.2026 (Bauer `bestand-rot-0512`): Stitch bleibt offen, The One Piece und die Quarantäne sind behoben

**Stitch (8964) — „kein Fix möglich“ gilt weiter, aber der Befund ist genauer.** Gemessen im Nachbau (Stand 9c4d3c65, ohne Quarantäne): 8964 hat `streams: []` und als einzigen Weg `watchLinks` „Ausgabe bei aniSearch“ (`kind: buy`, ohne `dubRanges`). Dass es die deutsche Fassung der ganzen Staffel gibt, ist belegt: aniSearch 6271 führt „Deutsch: Yuna & Stitch Staffel 3, Abgeschlossen, synchronisiert, 17.06.–26.07.2013, The Walt Disney Company“ und deutsche Titel für alle 29 Folgen (`data/anisearch-folgen.json`); zeichentrickserien.de/yuna-und-stitch.htm (robots.txt ohne Sperre für die Seite) listet Staffel 3 mit deutschen Titeln Nr. 51–80, Nr. 77–79 sind die Folgen 27–29; de.wikipedia.org „Yuna & Stitch“ nennt FFS Berlin als Synchronfirma, 30 Folgen. **Nicht belegt** ist, dass die Folgen 1–26 gesendet wurden: zeichentrickserien.de nennt kein deutsches Sendedatum je Folge (die Datumsspalte ist das US-Datum; Gegenprobe: 12.01.2013 gegen aniSearchs deutsche Spanne ab 17.06.2013), und keine der Quellen nennt den Sender. Es gibt keinen Weg, an den ein `dubRanges`-Handbeleg ehrlich passte: Ein Handbeleg hängt an einem Anbieter-Weg (`anilistId|platform|url`), eine Fernsehausstrahlung hat keinen, und `watchLinks` mit `kind: buy` behaupteten ein Kaufangebot, das es nicht gibt (zeichentrickserien.de kennt keine deutsche DVD). Gebaut wurde nichts; offen für Daniel: (a) 8964 bleibt zurückgestellt, (b) ein Handbeleg-Weg „Fernsehausstrahlung belegt“ ohne Anbieter-Link (Code, eigener Auftrag) oder (c) die Genehmigung für fernsehserien.de.

**The One Piece (171630, aniSearch 18939): keine falsche Bindung.** aniSearch führte den Eintrag (WIT Studio, MAL 57557, Netflix, 7 Folgen, 02.2027) am 05.12.2026 04:38 (Sammler-Commit 9c4d3c65) zum ersten Mal mit Marke `d` (Deutsch, Netflix, „Zukünftig“); am Vortag stand dort `-`. Der Titel steht richtig hinter dem Toggle: sein japanischer Start (`jpStart` 2027-02-04) steht aus (`bau/hinter-toggle.ts`, Daniel 15.08.2026). Die Auslieferungs-Invariante DD-06 nahm einen künftigen Start schon aus, die Bestandswache `check-synchro-widerspruch-bestand.ts` nicht: zwei Regeln für dieselbe Frage. Jetzt eine (`startAussteht` in `lib/synchro-widerspruch.ts`, gelesen von der Wache und von DD-06; `jpStart` oder `jpStartTag`, Start heute zählt als erreicht). Sobald der Start da ist und aniSearch `d` hält, wird die Wache wieder rot, wie gewollt.

**Warum die Quarantäne den Bau nicht grün machte.** Der Neubau ohne 171630 brach selbst an DD-06 ab (Lauf 47477051846, 04:43:07; die „2 rot“ im Protokoll sind das erneut gedruckte alte Protokoll). Ursache: 171630 stand im Bau schon in `verschoben` (aus dem Hauptbestand hinter den Schalter), `stelleZurueck` findet ihn in `titles` deshalb nicht mehr (und meldet nur 8964), und `schreibeOhneSynchro` trug ihn aus `verschoben` wieder ein, in der Form mit `jpStartTag` statt `jpStart`, die die DD-06-Ausnahme nicht erkannte. Gemessen am Nachbau: ohne Quarantäne „17.800 Titel (aus 18.110 im Katalog, 2.476 nachgetragen)“, mit „aus 18.108, 2.477 nachgetragen“. Fix: `schreibeOhneSynchro` filtert `verschoben` ebenfalls durch `ohneZurueckgestellte`; der Verlust-Riegel kennt zurückgestellte Titel schon. `meta.quarantaene` führt einen so zurückgestellten Titel nicht (nur `stelleZurueck` füllt sie); das ist bekannt und hier nicht geändert.

## `check-invarianten.ts --bestand` läuft nirgends (05.12.2026)

Der Bestandslauf der Invarianten (`node pipeline/check-invarianten.ts --bestand`, Zweig `if (process.argv.includes('--bestand'))` in `pipeline/check-invarianten.ts`) ist in keinem Workflow und in keinem npm-Skript verdrahtet. Beleg an `zug` (05.12.2026): `grep -rn "--bestand" .github package.json tools/*.mjs tools/*.sh tools/*.txt` mit Filter auf „invar“ ohne Treffer; `tools/check-logic-liste.txt` führt `pipeline/check-invarianten.ts` nur ohne Schalter (die Gegenproben mit Fixtures). Die Regeln über `public/data` (auch die Kanal-Fehler D-25 bis D-27) laufen daher nur, wenn jemand sie von Hand startet; ein Fehler im ausgelieferten Bestand blieb dadurch unbemerkt. Laut Messung Bauer Q9x blieben so Kanal-Fehler stehen (der einzelne Fall wurde hier nicht nachgestellt).
- **Folge:** „Invarianten sind geprüft“ gilt nur für die Gegenproben, nicht für den Bestand. Ein Aufruf mit `--bestand` gehört in die Bestandsprüfungen (`check-bestand-liste.txt`) und braucht eine Ausgabe-Zeile je Regel; nicht umgesetzt (eigener Auftrag).

### Nachtrag 09.12.2026 (Bauer N-AI): Bestandslauf der Invarianten ist umgesetzt

Der Punkt „nicht umgesetzt (eigener Auftrag)“ oben ist erledigt: `tools/check-bestand-liste.txt:67` führt `pipeline/check-invarianten-bestand.ts`, das `pipeline/check-invarianten.ts --bestand` als Kind fährt, die Ausgabe durchreicht, die Schlusszeile `VERSTÖSSE: <n>` schreibt und je genanntem Titel eine Marke setzt (Exit 1 bei Verstoß, Absturz, Zeitüberschreitung). Der Prozess-Test `pipeline/check-invarianten-bestand-lauf.ts` steht in `tools/check-logic-liste.txt:422`. Eingeführt mit #6094 (Commit 0f092e4990, Q9aa; Beleg `git log origin/zug -S"check-invarianten-bestand" -- tools/check-bestand-liste.txt`). Der Absatz oben bleibt als Stand vom 05.12.2026 stehen.

Übrige „offen“-Stellen des Dokuments (Stand origin/zug 09.12.2026): Stitch 8964 (Beleg für Folge 1–26, Entscheidung Daniel) ist ein Datenbeleg-Fall, kein Prüfungsfall und hier nicht nachgeprüft (kein Bau, kein Netz); `Grenzen` (Sicherheitswerte nachführen) ist eine Dauerbemerkung. Eine offene, automatisch prüfbare Fehlerart fand der Abgleich nicht.

## Wochenwache 11.12.2026: 24 neue Funde (DD-10, DD-02, DD-16, DD-19)

`npm run detektiv` und `--wache` am Stand `origin/zug` vom 11.12.2026: 24 neue Schlüssel (DD-10 1, DD-02 1, DD-16 21, DD-19 1). Die Bekannt-Liste hat danach 84 Schlüssel (DD-10 4, DD-02 10, DD-24 19, DD-16 51; vorher 69, gezählt über alle Regeln der Datei).

| Fund | Beurteilung | Folge |
|---|---|---|
| DD-10 Marronniers (Prime) | Kein Datenfehler: AniList (GraphQL, 11.12.2026) führt RELEASING, 20 Folgen, Folge 10 lief am 05.12., Folge 11 am 12.12., Finale 13.02.2027; beobachtet sind nur Folge 1 und 2 | Bekannt, Ablauf 13.02.2027 |
| DD-02 Wolf Girl & Black Prince (13 statt 12) | Anime2You nennt am 03.12. 13 Folgen (komplett), am 28.10. noch 12; AniList: 12 plus eine OVA (21007, 1 Folge). Vermutung: Aniverse zählt die OVA mit; Anbieterseite nicht abrufbar | Zahl der Quelle bleibt, Bekannt |
| DD-19 Cross Ange (Aniverse-Kanal) | **Regelfehler:** aniSearch führt `d` (vertont), der Titel hat kein `deErstausgabe`; die Ausnahme für Aniverse-Kanal-Termine kannte nur `deErstausgabe.synchro` | Regel nimmt auch aniSearch `d`/`c` aus (nicht `p`), `anisearchMarke` liegt jetzt in `laden.ts` (DD-24 nutzt dieselbe Funktion); Test und 7 Mutanten |
| DD-16, 11 Namenssuchen | Keine eindeutige EAN (Datum oder Ausgabe passt nicht zu `data/disc-ausgaben.json`); das Panel beschriftet die Namenssuche als Suche. Die Anime2You-Tabellen verlinken teils eine Produktseite (Petals of Reincarnation, Snowball Earth, Burst Angel, Kill Blue Vol. 1, Shiboyugi, nach Name und Tag gleich); nicht übernommen, weil ein Handlink ohne EAN in die Ratsche `data/disc-handlinks-stand.json` zählt und die EAN-Suche vorgeht | Bekannt (90 Tage) |
| DD-16 Inazuma Eleven (`auto-5231-disc`) | Doppel des Handeintrags `inazuma-eleven-s1-box` (gleicher Tag 18.12.); Artikel 1074177 stand nicht in dessen `sources` | Quelle am Handeintrag ergänzt; Teilbau `releasesAus` (11.12.2026, Handeintrag mit Kuratierungsdatum 04.09., echte `anime2you.json`): ohne die Quelle entsteht `auto-5231-disc`, mit ihr nicht (39 gegen 38 neue Termine); der volle Bau steht aus |
| DD-16, 7 `auto-a2y-*` (Bocchi ×3, Sakamoto Days ×2, Yamada-kun 05.02., Infinite Dendrogram) | Zwischentermine aus Verschiebungsartikeln. Die Annahme „überholt, der nächste Bau erzeugt sie nicht mehr“ ist **nicht belegt**: der Teilbau `releasesAus` plus `termineAusClaude` (11.12.2026, Handeinträge mit Kuratierungsdatum, echte Extraktion) erzeugt alle neun Schlüssel der Bekannt-Liste weiter (46 Claude-Termine) | Keine Änderung; Bekannt-Liste trägt sie, Ursache offen |
| DD-16 Yamada-kun 06.11. und Dragon Ball Z 15.01. | **Offen (Bekannt nur 14 Tage):** Yamada: Artikel 1060934 nennt 06.11. für Vol. 1 (Versand im AniMoon-Shop), der Handeintrag trägt 20.11.; DBZ: der 15.01. gehört laut Artikel 1080380 zur Filmkollektion (Movies Box Vol. 2), der Eintrag `auto-a2y-813-disc-2027-01-15` trägt aber Ausgabe „Box 05/10 (Uncut)“ und den Artikel zu Box 5 (19.02. = `auto-813-disc`) | Ursache im Bau ungeklärt, eigener Auftrag |

`nukitashi-vol1` steht in der Bekannt-Liste und ist am 11.12.2026 **nicht** tot: `--wache` meldet 0 Mängel der Liste, der Fund besteht (Namenssuche, `releases.json` am 11.12.). Gegenprobe: `liste` in der Ausgabe von `--wache` ist `[]`.

## Neu geprüft: Nein nach dem Start bleibt nicht unwiderlegt im Bestand (Q6 N-202, 12.12.2026)

Fehlerart, die live stand: The Most Heretical Last Boss Queen (156040) zeigte am 26.11.2026 weiter „Im Angebot“, obwohl der Handbeleg nur den Originalton nannte (Beschreibung unter „Handbeleg-Nein nach dem Starttag widerlegt den deutschen Start“ in `datensatz.md`). Die Regel des Baus (`widerlegeNeinNachStart`, #5191) hatte nur einen Logik-Test mit Fixture; am ausgelieferten Bestand prüfte nichts, ob sie wirkt. Jetzt: `pipeline/check-nein-nach-start-bestand.ts` (`tools/check-bestand-liste.txt`) ruft dieselbe Regel auf den ausgelieferten `public/data/releases.json` auf (Kopien, Stichtag = Tag von `meta.generatedAt`, Belege nach diesem Tag zählen nicht) und ist rot mit Titelmarke, wenn sie einen Termin noch widerlegen würde (`pipeline/lib/nein-nach-start-bestand.ts`). Test mit Fixture und Prozesslauf: `pipeline/check-nein-nach-start-bestand-regel.ts` (`check:logic`), Mutationsliste `tools/mutationen/nein-nach-start-bestand.json` (13 Mutanten, 13 rot).

Gemessen am Stand `public/data` vom 11.12.2026 19:18 UTC: 1015 Termine, 11 mit `sprache: offen`, davon 4 automatisch; 2 tragen `widerlegt`; die Prüfung meldet 0 Treffer, es braucht keine Bekannt-Liste. Nicht berührt: Handbelege ohne Starttag, Kanal-Nein ohne Beleg (Trinity Seven) und Termine von Hand.

## Stitch (8964): abgeschlossene deutsche Ausstrahlung belegt die Folgen vor dem Termin (N-297, 12.12.2026)

Der Nachtrag vom 05.12. („kein Fix möglich“) übersah einen Beleg, der im Bestand liegt: aniSearch führt für 8964 den deutschen Block „Yuna & Stitch Staffel 3, Abgeschlossen, synchronisiert (dubbed), 17.06.2013 – 26.07.2013, The Walt Disney Company“ (`data/anisearch.json`, Schlüssel 8964, abgerufen 29.11.2026) und deutsche Titel aller 29 Folgen (`data/anisearch-folgen.json`, Kennung 6271). Der Bau macht daraus `deErstausgabe` mit Anfangstag, Endtag und Synchro-Marke (`terminAusEintrag` gibt für diese Zeile `start 2013-06-17, ende 2013-07-26, synchro: true`; `eigenerTerminVerdraengt` lässt sie stehen, weil sie vor dem eigenen Start 27.09.2026 endete). Die drei Sendungen der Folgen 27–29 sind also das Ende einer Staffel, die 2013 vollständig lief; kein Sammler hat falsch gesetzt (die tv.de-Zuordnung zu Folge 27–29 stimmt mit den deutschen Folgentiteln überein).

Regel (`ausstrahlungBelegtFolgen` in `pipeline/lib/folgen-vor-start.ts`, gelesen von `davorOhneBeleg`): Ein Titel mit Synchro-Marke, Anfangs- und Endtag in `deErstausgabe`, ohne `teil` und mit Endtag vor dem Bautag gilt für alle Folgen bis `episodes` als belegt. Eine laufende, künftige oder abgebrochene Ausgabe belegt nichts. Die Fremdangabe „laut aniSearch“ ersetzt keinen Anbieter-Handbeleg; sie hebt nur die Rückstellung auf. Der Kasten ändert sich nicht (mit Synchro-Marke steht dort „Alle 29 Folgen auf Deutsch“). Nicht belegt bleibt das Sendedatum je Folge: fernsehserien.de und wunschliste.de sind ohne Genehmigung tabu, de.wikipedia „Yuna & Stitch“ nennt für Staffel 3 keine deutsche Ausstrahlung (Abruf 12.12.2026).

Reichweite (Prüfer 6686, 12.12.2026, gemessen an `public/data` mit `titles-core.json` + `cartoons.json`: 1667 Titel, 1007 Termine): Nur 2 Titel haben überhaupt Folgen vor dem frühesten Termin, Solo Leveling Season 2 (176496; `deErstausgabe` ohne Endtag, also nicht freigegeben) und The Mighty Nein (-219080; ohne `deErstausgabe`, gedeckt durch Handbeleg); die Regel gibt im Bestand **0** Titel zusätzlich frei, außer dem zurückgestellten 8964. Grenze: Hätte ein Titel nach Art der Mighty Nein (Folgenzahl durch TMDB gehoben) zusätzlich einen abgeschlossenen aniSearch-Block der ersten Hälfte, würde die Regel ihn freigeben; `durchAusstrahlungFreigegeben` und eine `⚠ WARNUNG`-Zeile in `pipeline/check-folgen-vor-start-bestand.ts` nennen jeden solchen Titel im Bestandsbau, damit es nicht still geschieht.

## Wochenwache 12.12.2026 (Nachtrag zu 11.12.): Rest nach #6576 (N-299, 13.12.2026)

Die 17 Funde der Wochenwache (12.12. 14:33) stammen vom Stand vor #6576 (gemergt 12.12. 16:58). `npm run detektiv -- --nur DD-10,DD-02,DD-16,DD-19` am Stand `origin/zug` (13.12.2026) zeigt DD-10 4, DD-02 10, DD-16 52, DD-19 0 Treffer; `--wache` meldet davon nur 4 neue Schlüssel (alle DD-16) und 3 tote Schlüssel der Liste. Die Bekannt-Liste hat danach 85 Schlüssel (DD-10 4, DD-02 10, DD-24 19, DD-16 52; gezählt über alle Regeln der Datei).

| Fund | Beurteilung | Folge |
|---|---|---|
| DD-10 Marronniers, Tank Chair, Tokyo Revengers S3, Space Mercenary | schon bekannt (#6576); Marronniers: Quelle AniList 11.12.2026 (RELEASING, Folge 11 am 12.12., Finale 13.02.2027), nicht neu abgerufen | keine Änderung |
| DD-02 Wolf Girl & Black Prince (13 statt 12) | schon bekannt (#6576), Beurteilung dort | keine Änderung |
| DD-16 Inazuma Eleven S1 | Doppel schon in #6576 behoben; der Fund `inazuma-eleven-s1-box` ist keine neue Meldung von `--wache` | keine Änderung |
| DD-16 4 neue Namenssuchen: `koenigin-der-tausend-jahre-komplettbox` (handgepflegt, löst den toten Schlüssel `auto-a2y-1548-disc-2027-01-28` ab), Shin-chan 29.01., Sakamoto Days 11.12., Bocchi the Rock! 15.01. | gleiche Klasse wie die 51 bekannten: Namenssuche ohne eindeutige EAN, im Panel als Suche beschriftet; ein Handlink ohne EAN zählt in die Ratsche `data/disc-handlinks-stand.json`; amazon.de wird nicht abgerufen | Bekannt (90 Tage) |
| 3 tote Schlüssel (`auto-a2y-1548-disc-2027-01-28`, `auto-a2y-154965-disc-2026-11-06`, `auto-a2y-813-disc-2027-01-15`) | schlagen im Bestand nicht mehr an: Yamada-kun Vol. 1 trägt 20.11., Dragon Ball Z 15.01. steht als Filmbox Movies Vol. 2 (`releases.json`, 13.12.2026); die zwei als „OFFEN“ geführten Fälle sind damit im Bestand erledigt, die Ursache im Bau habe ich nicht untersucht | aus der Liste entfernt (`--bekannt-schreiben` räumt tote Schlüssel selbst) |
