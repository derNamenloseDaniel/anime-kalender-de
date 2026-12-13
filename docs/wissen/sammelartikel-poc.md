# Sammelartikel selbst lesen — PoC (08.10.2026)

Fahrplan-Schritte 6 und 7 in [autonomie-plan.md](../autonomie-plan.md): Was heute ein Mensch aus
Sammelartikeln abschreibt (Crunchyrolls Season-Lineup, Anime2Yous Anbieter-Listen), soll ein Lauf selbst
in Termine, Ankündigungen und Synchro-Befunde übersetzen. Dieser PoC misst, wie weit ein regelbasierter
Weg trägt. **Nichts davon ist in den Bau eingehängt**; der Code liegt in `pipeline/sammelartikel-poc.ts`
und `pipeline/lib/aussagen*.ts`, die Zusicherungen in `pipeline/check-sammelartikel.ts`, die Ausgabe in
`data/proposals/aussagen.json` (ohne Handlungstexte, siehe Rechte).

**Stand 11.12.2026:** Der Leser läuft weiter im Vorschlagsmodus, aber der Bau liest `data/proposals/aussagen.json` seit PR 6057: `pipeline/bau/claude-termine.ts:26` stellt die Aussagen als Schatten neben Claudes Vorschläge (Protokoll `data/proposals/anime2you-leser-schatten.json`); scharf, also als Termine, werden sie nur mit `ANIME2YOU_LESER_SCHARF=1` (Vorgabe aus, kein Treffer unter `.github`; Abschnitt „Leser-Aussagen neben Claude“ in `quellen.md`). Abschnitte „Vorschlagslauf“ und „Leser erweitert“ unten beschreiben den Vorschlagslauf davor. Die Bausteine liegen heute so: Aussage und `konfidenz()` in `pipeline/lib/aussagen.ts:164`, `ordneZu` in `pipeline/lib/aussagen-zuordnung.ts:179`, `bestandZu()` in `pipeline/lib/aussagen-abgleich.ts:66` (nicht mehr in `sammelartikel-poc.ts`), der Lauf in `pipeline/lib/sammelartikel-lauf.ts` (`aussagenAusAnime2You`, Zeile 190), die Zusicherungen in `pipeline/check-sammelartikel.ts` und `pipeline/check-sammelartikel-tabellen.ts`. Zahlen und Tabellen unten sind der Lauf vom 08.10.2026 und bleiben Geschichte.

Aufruf: `npx tsx pipeline/sammelartikel-poc.ts --roh <Ordner mit HTML-Kopien>` (ohne Kopie holt er live;
Anime2You per `fetch`, Crunchyroll per Playwright). Alle Zahlen unten: Lauf vom 08.10.2026 gegen
`public/data/*` vom Stand `e18cb9e74`.

## Die Bauweise: Artikel → Aussagen → Zuordnung → Abgleich

1. **Lesen** (`lib/aussagen-anime2you.ts`, `lib/aussagen-crunchyroll.ts`): Ein Artikel wird zu einer Liste
   von **Aussagen** — je Titel eine: `titel`, `zusatz` („Staffel 2"), `art` (`start`, `omu-start`,
   `synchro-angekuendigt`), `plattformen`, `datum` mit `datumBedeutung` (genannt / OmU-Start / Tag der
   Meldung), `deutsch` (`ja` / `nein` / `angekuendigt` / `unklar`), `woechentlich`, `zeit`, `folgen`, die
   Quelle mit Veröffentlichungs- und Änderungsdatum, das **Zitat** (die gelesenen Zeilen) und eine
   **Konfidenz** (`lib/aussagen.ts`, `konfidenz()`): das schwächste Glied aus Sprache (genannt 0,95,
   angekündigt 0,9, nicht genannt 0,5), Tag (genannt 0,95, „ab sofort" = Tag der Meldung 0,8, nur Monat 0,7,
   keiner 0,6) und Anbieter (genannt 1, sonst 0,6).
2. **Zuordnen** (`lib/aussagen-zuordnung.ts`): Name **und** Japan-Start, nie Name allein — bei einem
   Simulcast muss `jpStart` des Kandidaten innerhalb von 7 Tagen um den genannten Tag liegen (`ANKER_TAGE`;
   gemessen: 90 × 0 Tage, 46 × 1, 1 × 2, 2 × 7 — Netflix zeigt „Dragon Ball Super: Beerus" eine Woche nach
   Japan). Erst der genaue Name (inklusive Synonyme, Staffelangaben normiert: „2nd Season", „Staffel 2",
   „II" → `s2`), dann der Wortvergleich wie `bewerteTreffer` (geteilt ×2, fremd und fehlend je −1, kein
   fehlendes Wort erlaubt). „Film"/„The Movie" verlangt einen Film, „Staffel" keinen; ein aniSearch-Doppel
   desselben Jahres neben dem AniList-Titel fällt weg. Was nicht eindeutig ist, bleibt **offen** mit Grund und
   Kandidaten; ein Zusatz, der keine Staffel benennt („Staffel 4 bis 8", „Episode 121 bis 240",
   „Sonderfolgen"), wird zum `vorbehalt` an der Zuordnung.
3. **Abgleichen** (`bestandZu()`, Stand 11.12.2026 in `lib/aussagen-abgleich.ts`, am 08.10.2026 in `sammelartikel-poc.ts`): `bekannt` (Release desselben Anbieters am
   selben Tag bzw. Ankündigung/Synchro-Beleg vorhanden), `abweichend` (anderer Tag), `neu`.

Kein Schritt braucht ein Sprachmodell: Die Artikel folgen einer festen Vorlage (Kopfzeile in Guillemets,
darunter `Start:`/`Sprache:`/`Stream:`/`Hinweis:`; Crunchyroll `OmU:`/`DE:`). Wo ein Modell helfen würde,
steht unten.

## Korpus: 15 Artikel, 221 Aussagen

| Artikel | Aussagen | deutsch ja / angek. / nein / unklar | zugeordnet | offen | Bestand |
|---|---|---|---|---|---|
| Anime2You „Netflix: Alle Anime-Neuzugänge im Oktober 2026" (23.09.) | 12 | 8 / 0 / 4 / 0 | 11 | 1 | 6 bekannt, 1 abweichend, 4 neu |
| Anime2You „ADN kündigt 25 Simulcasts und Katalogtitel für Oktober 2026 an" (28.09.) | 25 | 7 / 0 / 16 / 2 | 24 | 1 | 7 bekannt, 17 neu |
| Anime2You „Crunchyroll ergänzt zehn weitere Anime-Neuzugänge" (07.10.) | 10 | 0 / 2 / 8 / 0 | 10 | 0 | 10 neu (OmU) |
| Anime2You „Crunchyroll erweitert Anime-Katalog um sechs Neuzugänge + Synchro" (04.10.) | 6 | 1 / 0 / 5 / 0 | 6 | 0 | 1 bekannt, 5 neu (OmU) |
| Anime2You „Drei Anime-Neuzugänge ab sofort auf Netflix verfügbar" (04.10.) | 3 | 1 / 0 / 2 / 0 | 3 | 0 | 1 bekannt, 1 abweichend, 1 neu |
| Anime2You „aniverse kündigt sechs neue Herbst-Simulcasts 2026 an" (30.09.) | 6 | 0 / 0 / 6 / 0 | 6 | 0 | 6 neu (OmU) |
| Anime2You „AKIBA PASS TV kündigt zwei neue Herbst-Simulcasts 2026 an" (28.09.) | 2 | 0 / 0 / 2 / 0 | 2 | 0 | 2 neu (OmU, kein Anbieter im Bestand) |
| Anime2You „Disney+ ergänzt zwei weitere Anime-Neuzugänge" (17.09.) | 2 | 2 / 0 / 0 / 0 | 2 | 0 | 2 neu |
| Anime2You „Prime Video fügt drei Anime-Neuzugänge zu seinem Katalog hinzu" (29.09.) | 3 | 2 / 0 / 1 / 0 | 3 | 0 | 1 bekannt, 2 neu |
| Anime2You „Crunchyroll zeigt 13 Anime-Neustarts im Herbst 2026 auf Deutsch" (15.09., Spiegel des Crunchyroll-Synchro-Artikels) | 13 | 0 / 13 / 0 / 0 | 13 | 0 | 13 bekannt |
| Anime2You „Crunchyroll kündigt 19 neue Simulcasts für Herbst 2026 an" (15.09., Spiegel des Lineups) | 19 | 0 / 4 / 15 / 0 | 19 | 0 | 4 bekannt, 15 neu (OmU) |
| Crunchyroll „Anime-Lineup der Herbst-Season 2026" (15.09., geändert 05.10.) | 44 (+6 „Weiterlaufende" übersprungen) | 0 / 13 / 31 / 0 | 42 | 2 | 42 bekannt |
| Crunchyroll „deutsche Synchros für Herbst 2026" (15.09.) | 13 | 0 / 13 / 0 / 0 | 12 | 1 | 12 bekannt |
| Crunchyroll „Anime-Lineup der Sommer-Season 2026" (17.06.) | 53 | 1 / 12 / 40 / 0 | 51 | 2 | 12 bekannt, 39 neu (OmU) |
| Crunchyroll „deutsche Synchros für Sommer 2026" (17.06.) | 10 | 0 / 10 / 0 / 0 | 10 | 0 | 10 bekannt |

Summe: 221 Aussagen, **214 zugeordnet (97 %)**, 7 offen, 6 mit Vorbehalt, 2 mit Widerspruch im Artikel.
Zuordnungswege: 139 × Name + Japan-Start, 65 × genauer Name, 10 × Wortvergleich. „neu (OmU)" ist kein
Fehlbestand: OmU-Starts sind nach Projektregel keine Kalendertermine.

## Gegenprobe von Hand

Drei Artikel Zeile für Zeile gegen die Ausgabe gelesen (Sprache, Tag, Anbieter, Zuordnung je Aussage):

| Artikel | Köpfe im Artikel | Aussagen | richtig | falsch | fehlend | Befund |
|---|---|---|---|---|---|---|
| Netflix Oktober 2026 | 12 | 12 | 12 Lesung, 11 Zuordnung | 0 | 0 | 1 offen zu Recht („One Piece: Elbaph-Arc" ist bei uns kein eigener Titel); 2 Vorbehalte zu Recht („Staffel 1 und 2", „Sonderfolgen"); `abweichend` bei Ranma ½ Staffel 3 ist ein echter Befund: der Artikel nennt den OmU-Start 03.10., der Bestand den Synchro-Start 05.10. |
| ADN Oktober 2026 | 25 | 25 | 23 Lesung, 24 Zuordnung | 0 | 0 | **Der Artikel widerspricht sich zweimal** (Madoka Film 1: Kurzliste „Dub + Sub", Block „Japanisch (UT)"; Film 3 umgekehrt) — der PoC kennzeichnet beide als `unklar` statt zu entscheiden. 1 offen zu Recht („Dreamland": der Katalog kennt nur den Titel von 2018). Alle 7 Aussagen mit deutschem Ton standen schon im Kalender. |
| Crunchyroll ergänzt zehn Neuzugänge (07.10.) | 10 | 10 | 10 / 10 | 0 | 0 | „Ab sofort verfügbar" → Tag der Meldung (Konfidenz 0,8); „Hinweis: Deutsche Synchronisation angekündigt" bei Rayearth und Detective → `angekuendigt`; Rayearth 2026 statt 1994 über den Japan-Start. |

Zwei Fehler, die die Gegenprobe fand und die jetzt Zusicherungen sind: „Ranma 1/2 – Staffel 3" traf
„Ranma 1/2: Film 3" (Staffel- und Filmnummern sahen gleich aus), „Revolutionary Girl Utena: The Movie" traf
die Serie (Formatwunsch fehlte).

**Gegen die Handdatei** `data/ankuendigungen.yaml` (48 Einträge, von Hand aus denselben Artikeln): Die 42
zugeordneten Lineup-Aussagen stimmen **in Titel, OmU-Tag und Synchro-Status alle 42 mit der Handdatei
überein** (0 abweichend, 0 nur automatisch); die 2 offenen (Dreamland, Paw & Palaces) hatte auch die Hand
ausgelassen; die 6 nur von Hand stammen aus anderen Artikeln (ADN-Lineup, aniverse) und werden aus dem
ADN-Artikel ebenso automatisch gefunden (dieselben sechs Kennungen 159042, 187316, 191656, 206774,
211877, 206949). Der Synchro-Artikel liefert 12 der 13 Hand-Synchros, der Anime2You-Spiegel alle 13
(Apothekerin Staffel 3 über den Japan-Start → Cour 1, wie die Hand entschied).

**Rückschau Sommer 2026:** Alle 10 im Juni angekündigten Synchros haben heute ein Crunchyroll-Release im
Bestand (Starts 04.07.–15.08.) — die Ankündigung war in 10 von 10 Fällen ein belastbarer Vorbote.

## Was der Bestand davon hätte

Von 89 Aussagen mit deutschem Ton oder Synchro-Zusage sind 86 zugeordnet, **79 davon schon bekannt**,
7 neu — und die 7 Neuen sind genau die mit Konfidenz 0,8 (Tag der Meldung) oder Vorbehalt: Campfire
Cooking S1 (Disney+, 17.09.), One Piece „Staffel 4 bis 8" (Disney+), Demon Slayer Infinity Castle I (Prime,
29.09.), My Happy Marriage „Sonderfolgen" (Netflix, 25.10.), Das Band der Unterwelt (Netflix, ohne Tag),
Rayearth und Detective S2 (Synchro angekündigt, Crunchyroll). Alle 74 Aussagen mit Konfidenz ≥ 0,9 und
ohne Vorbehalt sind bekannt: Der Lauf hätte rückblickend dasselbe eingetragen wie die Hand, ohne Widerspruch.

## Quellen, Rechte, Wege

| Quelle | Weg | robots.txt (08.10.2026) | Rechte | Entscheidung |
|---|---|---|---|---|
| **Anime2You** Anbieter-Sammelartikel | RSS (3 Feeds, schon angebunden) und **REST** `wp-json/wp/v2/posts?after=<Zeit>&search=…&_fields=id,date,modified,link,title,categories` (HTTP 200, 08.10.2026) — der bessere Auffindeweg: kein Blättern durch Feed-Seiten, Änderungsdatum je Artikel | `User-agent: *` sperrt nur `/wordpress/wp-admin/` und `/wordpress/wp-includes/`; namentlich gesperrt: DotBot, AhrefsBot, SemrushBot, MJ12bot, BLEXBot | Impressum nennt nur „© 2013 - 2026 Anime2You GmbH", keine AGB. Titel, Termine, Sprachangaben sind Tatsachen; die **Handlungstexte sind Sprachwerke** und werden nicht übernommen (nur ihre Länge) | **nutzen** — auch als Spiegel der Crunchyroll-Season-Artikel: beide erschienen am 15.09.2026 um 19:10 bei Anime2You mit denselben 13 bzw. 19 Titeln |
| **Crunchyroll** Season-Artikel (`/de/news/seasonal-lineup/`) | nur Playwright (Cloudflare gibt `curl` 14 KB ohne Artikel); JSON-LD mit `datePublished`/`dateModified` (Herbst-Lineup: 15.09. → 05.10., der Artikel wird nachgepflegt); Übersicht listet je Season Lineup, Synchros, Wochenprogramm | `/news` nicht gesperrt (nur `*/search`, Konto, Listen) | Nutzungsbedingungen (`/de/tos`, gelesen 08.10.2026), Abschnitt 5, wörtlich: „Darüber hinaus ist es Ihnen Folgendes … untersagt: … **Automatisierter Zugriff:** Roboter, Spider, Scraper, Deep-Links, … oder andere automatisierte Datenbeschaffung- oder Extraktionstools, -programme oder -algorithmen verwenden, um auf einen Teil der Dienste oder Inhalte zuzugreifen, diese zu erwerben, zu ändern, zu kopieren, zu überwachen …" sowie „**Gewerbliche Nutzung:** Ein Unternehmen bauen oder betreiben, das die Dienste nutzt, unabhängig davon, ob es gewinnorientiert ist oder nicht. Dieses Verbot umfasst … Texte …" | **nicht als Primärquelle** — die Aussagen stehen am selben Tag bei Anime2You. Offen für Daniel: `scrape-crunchyroll-woche.ts` (seit 25.09.) und die Beleg-Lesung lesen crunchyroll.com heute schon; die Handlungstexte („Inhalt:") dürfen nach diesem Wortlaut nicht übernommen werden, es sei denn, Crunchyroll stimmt zu |
| heise/Filmstarts-Monatslisten, ANN, manime, animenachrichten | — | — | — | verworfen, Gründe in [quellen.md](quellen.md) („News-Quellen im Vergleich", 25.09. und 06.10.2026): keine Sprachangabe bzw. zu selten |

Was Anime2You **nicht** spiegelt: die Handlungstexte Crunchyrolls (es schreibt eigene) und die Spalte
`DE: <Tag>`, wenn Crunchyroll später einen Synchro-Termin nachträgt (Sommer-Lineup: „BLACK TORCH DE: 4.
Juli"). Dafür meldet Anime2You den Synchro-Start als eigene Meldung, die `scrape-anime2you.ts` heute schon
liest.

## Wo ein Modell nötig wäre — und wo nicht

Nicht nötig: Alle 15 Artikel folgen Vorlagen; die Lesung ist deterministisch, und die Zusicherungen in
`check-sammelartikel.ts` stellen jede gefundene Form nach. Ein Modell brächte nur Nichtdeterminismus und
Kosten in die CI.

Nötig oder hilfreich, heute an einen Menschen zu geben (im Korpus 8 von 221 Aussagen, 3,6 %):

- **Zusätze, die keine Staffel benennen** (6 Vorbehalte: „Staffel 1 und 2", „Sonderfolgen", „Staffel 4 bis
  8", „Episode 121 bis 240", „Episode 52 bis 101", „2nd Cour"): Welcher unserer Titel ist gemeint, und sind
  es Folgen oder Staffeln? Das ist dieselbe Lücke wie `UNKLARER_TEIL` in `lib/sammelartikel.ts`.
- **Widersprüche im Artikel** (2): Kurzliste gegen Block. Ein Mensch würde die Anbieterseite prüfen; der
  Lauf kann nur kennzeichnen.
- **Fließtext-Meldungen** ohne Vorlage („Deutsche Synchro von Teil 2 der vierten Re:ZERO-Staffel startet
  später") bleiben bei `dubBefund`/`PAUSE_HINTS` in `scrape-anime2you.ts` — dort wäre ein Modell der
  nächste Schritt, aber die Messung vom 12.08.2026 (4 relevante Pausenmeldungen in 3.136 Artikeln) lohnt
  ihn nicht.

## Empfehlung

1. **Anime2You als Quelle, Crunchyroll nur als Gegenprobe** (Rechtslage oben; Entscheidung Daniel). Der
   Auffindeweg wird die REST-API mit `after=<letzter Lauf>`; Sammelartikel erkennt der Lauf an ihrer Form
   (mindestens zwei Köpfe mit Feldern), nicht mehr an der Überschrift (`ANBIETER_SAMMELARTIKEL` hat drei
   Artikel verpasst, `status.md` 02.10.2026).
2. **Schwelle für die Übernahme ohne Menschen:** `deutsch` ∈ {ja, angekuendigt}, Konfidenz ≥ 0,9,
   Zuordnung `name+start` oder `name-genau`, kein Vorbehalt. Das sind im Korpus 74 Aussagen, alle
   rückblickend richtig. `deutsch: ja` mit Tag → Termin (Quelle, `veroeffentlichtAm`, Zitat als Beleg);
   `angekuendigt` oder `omu-start` → Eintrag in der Form von `data/ankuendigungen.yaml` (automatisch erzeugt
   neben der Handdatei, Hand gewinnt).
3. **Konfidenz 0,8 („ab sofort")**: übernehmen als Termin mit `dateMeaning: 'available-from'` — „im
   Angebot seit" ist nicht „erschienen am" (CLAUDE.md), und genau das sagt „ab sofort".
4. **Alles andere** (offen, Vorbehalt, unklar, Konfidenz < 0,8) in `data/proposals/nicht-zugeordnet.json`,
   mit Grund und Kandidaten — die Liste gibt es schon, sie bekommt damit auch die Fälle, die heute still
   verworfen werden.
5. **Einbau**: `aussagenAusAnime2You` ersetzt `leseSammelartikel` in `scrape-anime2you.ts`
   (`sammelartikelNachholen`), `releasesAus` bekommt die Aussagen als Vorschläge; `ordneZu` arbeitet im Bau
   mit der `jpStart`-Karte aus `bau/02-titel.ts` statt mit `franchises.json`. Umbau und Verhaltensänderung
   getrennt: erst der Leser mit Bau-Vergleich (`tools/bau-vergleich.mjs`), dann die Übernahme.
   *Stand 11.12.2026: so nicht gebaut, anders gelöst.* `scrape-anime2you.ts` importiert weiter `leseSammelartikel` (Zeile 29, Aufruf Zeile 223); `aussagenAusAnime2You` läuft nur im Vorschlagslauf (`lib/sammelartikel-lauf.ts:190`; `git grep -n "aussagenAusAnime2You" origin/zug -- pipeline/bau` ist leer). Die Übernahme ging stattdessen über `termineAusClaude` (`pipeline/bau/claude-termine.ts`, Schatten und Schalter `ANIME2YOU_LESER_SCHARF`, siehe oben). Die Analyse dazu steht in `daniel-zum-abarbeiten/berichte/2026-12/anime2you-automatisch-2026-12-05.md`.
6. **Wiederlesen bei Änderung**: Crunchyroll pflegt den Lineup-Artikel nach (`dateModified` 05.10. bei
   Veröffentlichung 15.09.), Anime2You trägt Titel nach (`modified` in der REST-Antwort). Gelesen wird, wenn
   sich das Änderungsdatum bewegt — dieselbe Regel wie in `belege-lesen.ts`.

## Vorschlagslauf (eingehängt 08.10.2026, nur Vorschlagsmodus)

`pipeline/fetch-sammelartikel.ts` (`npm run data:sammelartikel`) läuft im Tageslauf `refresh-data.yml` hinter dem
Anime2You-Schritt. Er liest **nur Anime2You** (Crunchyroll bleibt unberührt, Nutzungsbedingungen siehe oben) und schreibt
**nur** `data/proposals/aussagen.json` (je Aussage: Kennung, `erstGesehen`, `geaendert`, `offenOderUnklar`, Ergebnis mit
Zitat, Konfidenz, Zuordnung, Bestandsabgleich; ohne Handlungstexte; Protokoll 60 Tage) und `data/sammelartikel-stand.json`
(`stand` = jüngster `modified_gmt`, `pauseBis`, `letzterAusgang`). `schreibeNurVorschlag()` verweigert jeden anderen Pfad;
`data/curated/` und `data/ankuendigungen.yaml` sind tabu — die Übernahme ist ein späterer, getrennter Schritt nach
einigen Wochen Auswertung dieser Datei (Schwellen: Empfehlung 2–4 oben).

- **Weg:** `wp-json/wp/v2/posts?modified_after=<Stand>&per_page=100&_fields=…,content` — ein Aufruf liefert Volltext bis
  100 Artikel (08.10.2026: 350 Artikel seit 14.09. in vier Aufrufen, 18 s). `orderby=modified` leitet der CDN auf die
  Liste ohne Parameter um (301) — nicht verwenden. Sammelartikel erkennt der Lauf an der Form (mindestens zwei Aussagen);
  Abgangsmeldungen („verlassen … den Katalog") werden vorher ausgelassen (`ABGANG`, „Verfügbar bis" ist kein Start).
- **robots.txt** wird je Lauf gelesen (`robotsErlaubt`, namentliche Gruppe vor `*`); nicht lesbar oder verboten = kein Abruf.
- **Pause statt Abbruch:** 403/429/Zeitüberschreitung (drei Versuche, 5 s/20 s) → `pauseBis` (Retry-After, 1–24 h), Stand
  rückt nicht vor, Exit 0. **Ausweichweg** (getestet mit `--ausweichweg`): Streaming-Feed (25 Meldungen) + Artikelseiten,
  höchstens 12 je Lauf; dort rückt der Stand nicht vor (Wiederlesen ist wegen der Kennung unschädlich).
- **Wochenwache** (`tools/wache-woechentlich.mjs`, montags): Zeile „Sammelartikel: N neue Aussagen, davon M offen/unklar"
  (letzte sieben Tage; offen/unklar = nicht zugeordnet, Vorbehalt oder `deutsch: unklar`), dazu ein Hinweis in
  `data/meldungen-an-claude.jsonl`; Befund erst nach 96 h ohne Lauf.
- **Bekannte Grenze:** Netflix-Meldungen über verlängerte Lizenzen („Death Note bleibt") liest der Leser als „ab sofort"
  (Konfidenz 0,8, Hinweis im Zitat) — vor einer Übernahme gegenzulesen.
- Messung 08.10.2026 (Fenster seit 14.09.): 350 Artikel, 43 Sammelartikel, 277 Aussagen, 42 offen/unklar.

## Leser erweitert um Tabellen, TV-Guide und Felder (05.12.2026, Scheibe 2 von „Anime2You automatisch lesen“)

Weiter Vorschlagsmodus, nichts geht in den Bau. Der Leser (`lib/aussagen-anime2you.ts`, neu `lib/aussagen-tabellen.ts`) liest zusätzlich:

- **Felder:** `Sendezeit:` (Aussage `tv`, Sender aus der Überschrift), `Verfügbar ab:`, `Verfügbar bis:` (`bis`), Doppelzeit
  „16:00 Uhr (OmU) und 17:00 Uhr (Dub)“ (`zeit` = Dub, `zeitOmu`; eine einzelne OmU-Zeit ist nie `zeit`), `Stream: Pluto TV`
  (`plutotv`). Anbieter ohne `PlatformId` („JustWatch TV“) stehen wörtlich in `anbieterText`.
- **Disc-Tabelle** „Titel Termin Format“ (Art `disc`) und **Verschiebungsliste** „Titel Alt Neu“ (Art `disc-verschoben`, `datum` = neu,
  `altDatum`), Verlag aus dem Kopf davor. Nur ein Jahr („2026 2027“) ergibt keinen Tag. Ein Tag ohne Jahr im Text, der mehr als
  60 Tage vor dem Artikel läge, bleibt ohne Tag (Jahresprobe); sind beide Jahre ergänzt und „neu“ liegt vor „alt“, bleibt auch das ohne Tag.
  Sprache steht nie in der Tabelle: `deutsch: unklar`.
- **TV-Guide-Zeile** `Sender · Folge a-b · Wochentag um|ab HH:MM Uhr` unter der Titelzeile (Art `tv`). Der Tag kommt aus „KW 44/2026“ der
  Überschrift plus Wochentag und trägt `datumBedeutung: abgeleitet-kw` (Konfidenz höchstens 0,8). „(OmU)“ im Titel = `deutsch: nein`,
  sonst `unklar`. Tagesbereiche („Montag bis Donnerstag“, „… und Freitag“, „täglich“) liest er nicht, er zählt sie.
- **Bestand:** Disc und TV bekommen den Status `nicht-abgeglichen` (kein „neu“, solange kein Abgleich besteht).
- **Zähler:** Jede Auslassung steht mit Grund in `aussagen.json` unter `verworfen` und im Lauf-Protokoll („Nicht übernommen“): `disc-zeile-unlesbar`,
  `disc-jahr-unsicher`, `tv-zeile-unlesbar`, `tv-zeile-ohne-titel`, `tv-ohne-kalenderwoche`, `stream-anbieter-ohne-plattform`,
  `block-feld-nicht-gelesen`, `artikel-abgang-uebersprungen` u. a. (alle Gründe: Tests `pipeline/check-sammelartikel-tabellen.ts`).
- **Grenze:** Wie die Tabellenzellen im echten WordPress-HTML stehen, ist von hier nicht prüfbar (anime2you.de ist aus der Cloud gesperrt):
  Der Leser nimmt eine Zeile „Titel 05.02. Blu-ray“ (so liegen die Volltexte im Repo) oder je drei Zeilen unter dem Kopf „Titel“ / „Termin“ / „Format“.
  Der erste Tageslauf nach dem Merge zeigt es an `verworfen` (viele `disc-zeile-unlesbar` oder `tabelle-ohne-verlagskopf` = andere Zellform).

## Abarbeitung der 43 offenen Aussagen der Wochenwache (12.12.2026)

Zählbasis: `data/proposals/aussagen.json` am Stand `origin/zug` 615cbca166, `erstGesehen` nach 04.12.2026 = 103 Aussagen, davon `offenOderUnklar` = 43 (die Zahl der Wochenwache vom 11.12.). Alle 13 Artikel am 12.12.2026 von `www.anime2you.de` gelesen (robots.txt ohne `Crawl-delay`, Sperre nur `/wp-admin/`, `/wp-includes/`, `/media/partner/`; 3 s Abstand); Gegenprobe je Aussage an `public/data/releases.json`.

**Ergebnis (43 = 23 + 2 + 2 + 2 + 10 + 4):** 23 bestätigt und schon im Bestand (9 Disc-Zeilen, 14 TV- und Streamzeilen), 2 neu angelegt (Conan Film 27: Joyn und ProSieben MAXX, `data/curated/streaming-nachtrag-2026.yaml`), 2 Elainas-Reise-Zeilen (Joyn-Eintrag neu, TV-Weg offen), 2 Zuordnungs- oder Deutungsfehler des Lesers (Suzume-Steelbook, Solo Leveling), 10 nicht anzulegen (kein deutscher Ton, kein Tag oder Realfilm), 4 unklar (Pokémon Horizonte: Wunder in Sicht ×2, Cyborg 009, World’s Finest Assassin). Warum der Leser sie als offen führt: Disc-Tabellen nennen nie eine Sprache, TV-Guide-Zeilen nur den Sender, dazu kommt ein Zuordnungsmangel bei Schreibweisen („Pentagram“ gegen „Pentagramm“).

| # | Aussage (Artikel) | Ergebnis | Beleg |
|---|---|---|---|
| 0 | Conan Film 27 bei Joyn, ab sofort (1080994) | bestätigt, neu angelegt (`detektiv-conan-film-27-joyn`, `estimated`) | „Sprache: Deutsch, Stream: Joyn (kostenlos)“; Titel 169754 hatte keinen Weg |
| 1 | Conan Film 27 TV 04.12. (1079563) | bestätigt, neu angelegt (`detektiv-conan-film-27-prosieben-maxx`, 20:15) | „Sprache: Deutsch“, Wiederholung 05.12. 01:10 |
| 2, 3 | MHA Two Heroes 11.12. / Heroes Rising 18.12., ProSieben MAXX (1079563) | bestätigt, im Bestand | „Sprache: Deutsch“; `auto-a2y-100723-tv-prosieben-maxx`, Heroes Rising 18.12. 20:15 |
| 4 | Suzume „ab sofort“ bei Crunchyroll (1080740) | widerlegt als Stream: Steelbook-Disc (4K), kein Streamingstart | Artikel „Acht limitierte Blu-ray-Steelbooks“; Disc 04.12. steht im Bestand |
| 5 | Naruto Shippuden Staffel 5, Disney+ (1079509) | bestätigt, im Bestand | Bestand Disney+ Staffel 5, 01.12. (`estimated`, „seit Kurzem“); der Leser fand die Staffel nicht |
| 6, 13 | Elainas Reise, ProSieben MAXX freitags (TV-Guide 49/50) | TV unklar, nicht angelegt; Joyn-Start bestätigt, neu angelegt (`elainas-reise-joyn`, Folgen 1–3) | Joyn „Episoden: 3 von 12, Sprache: Deutsch“; TV: drei Folgen je Freitag, Uhrzeit uneinheitlich (22:10 / 22:25 / 22:55), kein Modell für mehrere Folgen je Sendetag |
| 7, 14 | Akame ga Kill! ProSieben FUN, Mo (TV-Guide) | bestätigt, im Bestand | Bestand TV ProSieben FUN weekly ab 16.11. |
| 8, 15 | Dororo ProSieben FUN, Mo (TV-Guide) | bestätigt, im Bestand (Leser: ohne Zuordnung) | Bestand TV ProSieben FUN weekly ab 11.10. |
| 9, 16 | Pokémon Horizonte: Wunder in Sicht, SUPER RTL Sa (TV-Guide) | unklar: Staffelzuordnung offen | Leser: `name-teil`; Bestand führt Titel 158871 ohne diese Staffel getrennt |
| 10, 17 | Beyblade X, TOGGO plus Sa (TV-Guide) | bestätigt, im Bestand | Bestand TV TOGGO plus weekly ab 19.09. |
| 11 | Pokémon Reisen, letzte Folge Mo (TV-Guide 49) | bestätigt, im Bestand | Bestand TV TOGGO plus, Titel 112153 |
| 12 | Pokémon Horizonte, Staffelfinale Do (TV-Guide 49) | bestätigt, im Bestand | Bestand TV Super RTL weekly ab 16.09. |
| 18 | MHA Two Heroes, Fr (TV-Guide 50) | bestätigt, im Bestand | siehe 2 |
| 19 | Tokyo Godfathers, ZDFneo So 13.12. 16:00 (TV-Guide 50) | bestätigt, im Bestand | `auto-a2y-759-tv-zdfneo` |
| 20 | YAIBA, ProSieben MAXX, Folge 24 am 11.12. (TV-Guide 50) | bestätigt, im Bestand | Bestand TV und Joyn |
| 21 | Solo Leveling, Folge 25 am 11.12. (TV-Guide 50) | Zuordnungsfehler des Lesers: gehört zu Staffel 2 (176496), im Bestand | Bestand TV ProSieben MAXX ab 25.09. |
| 22 | Lord of Mysteries Staffel 2, Januar 2027 (1081807) | nicht anlegen: „Sprache: Chinesisch (UT)“, kein Tag | Artikel |
| 23, 24, 26, 27, 28, 29, 30, 31, 32 | Prinzessin Mononoke, Burst Angel, Petals of Reincarnation, Snowball Earth, Arte, Infinite Stratos (zwei Zeilen), Kill Blue, SHIBOYUGI als Disc (1082972) | bestätigt, im Bestand; Jahr 2027 richtig ergänzt (Meldung 09.12.) | Bestand `auto-164-disc`, `auto-a2y-109/179950/196144/110547/9041/198113/180746-disc-…`; Arte, Infinite Stratos und Kill Blue haben zusätzlich 22.01. (polyband-Shop, Artikel 1080935, 1075784, 1080696) neben 29.01. (Handel) |
| 25 | Cyborg 009: Call of Justice, Komplettbox inkl. Film, 25.03. (1082972) | unklar, nicht angelegt | im Bestand nur drei Film-Titel (87481–87483), keine Serie; Zuordnung wäre geraten |
| 33 | Conan Episode 151–235 „ab sofort“ (1082980) | nicht anlegen: neue OmU-Fassung, Ton war zuvor schon deutsch | Artikel: „Die Episoden waren zuvor nur mit deutscher Synchronisation verfügbar“ |
| 34 | Fafner Special und Spin-off (1082980) | nicht anlegen: „Japanisch mit englischen Untertiteln“ | Artikel |
| 35 | Huo Wang (1082980) | nicht anlegen: „Chinesisch (UT)“ | Artikel |
| 36 | I Got a Cheat Skill Staffel 2, Januar 2027 (1081807, 1081668) | nicht anlegen: „Japanisch (UT)“, kein Tag | Artikel |
| 37 | The World’s Finest Assassin Staffel 2, Januar 2027 (1081668) | unklar: Sprache und Tag fehlen | Artikel nennt nur „Januar 2027“ und die Lizenz bei Crunchyroll |
| 38, 39, 40 | Sonic the Hedgehog 1–3 (Kinostart Teil 4, 18.03.2027; 1083096) | kein Animationsfilm (Realfilm mit CGI-Figur): nicht anlegen | `titles.json` führt keinen dieser Filme; ein Ausschlussweg ist nicht nötig, solange sie nie im Titelbestand stehen |
| 41, 42 | Sonic the Hedgehog 2 bei Netflix am 31.12. (1083454, 1073600) | wie 38–40 | wie 38–40 |

Überschneidung mit dem Zweig „detektiv-wochenwache-1112“ (Daten-Detektiv): nur dieselben Disc-Kennungen (`auto-110547-disc`, `auto-198113-disc`, `auto-a2y-109-disc-2027-03-25`) in `data/detektiv-bekannt.json` (Kaufweg-Hinweis, anderes Feld); dieser PR fasst keine davon an.

## Zweite Abarbeitung: 47 offene Aussagen der Wochenwache vom 12.12.2026 (N-301)

Zählbasis: `data/proposals/aussagen.json` am Stand `origin/zug` f0e4951bab, `erstGesehen` nach 04.12.2026 = 107 Aussagen, davon `offenOderUnklar` = 47 (die Zahl der Wochenwache vom 12.12.). Die 47 sind die 43 der Abarbeitung oben (Nummern 0–42, bereits entschieden und im Zweig) plus 4 neue Zeilen (Nummern 43–46) aus Artikel 1082936 (Anime2You, 11.12.2026), die der Lauf am 12.12. dazulegte. Der Leser hat keinen Erledigt-Marker; erledigte Zeilen zählen bis zum Ablauf der sieben Tage weiter.

Messung der Restzahl: `frischeDiscTvAuf` (Bestandsabgleich N-170) über alle gespeicherten Aussagen gegen `public/data/releases.json` gibt für dieselben 107 Aussagen noch 27 offene/unklare (statt 47). Das sind die 25 Zeilen der Tabelle oben, deren Bestandsweg der Abgleich nicht erkennt (Starts ohne Zuordnung, Zeilen ohne Folgenabgleich, Nicht-Animation), plus die beiden Cyborg-Zeilen unten. Neue Entscheidungen ergibt das nicht: jede der 27 steht oben oder unten mit Ergebnis und Beleg.

Artikel 1082936 am 12.12.2026 von `www.anime2you.de` gelesen (robots.txt ohne `Crawl-delay`, Sperre nur `/wp-admin/`, `/wp-includes/`, `/media/partner/`; ein einzelner Abruf). Der Artikel nennt für keinen der vier Titel eine Sprache (bei Disc-Tabellen üblich, deshalb `deutsch: unklar`).

| # | Aussage (Artikel) | Ergebnis | Beleg |
|---|---|---|---|
| 43 | Burst Angel, Komplettbox, 25.03.2027, Blu-ray (1082936) | bestätigt, im Bestand: der Abgleich zählt sie nicht mehr offen | `auto-a2y-109-disc-2027-03-25` (Quelle Artikel 1084173); Artikel 1082936: „alle 24 Episoden und die OVA Infinity“ |
| 45 | Petals of Reincarnation, Komplettbox, 25.03.2027 (1082936) | bestätigt, im Bestand | `auto-a2y-179950-disc-2027-03-25`; Artikel: „alle 13 Episoden“ |
| 46 | Snowball Earth, Komplettbox, 25.03.2027 (1082936) | bestätigt, im Bestand | `auto-a2y-196144-disc-2027-03-25`; Artikel: „alle 13 Episoden der ersten Staffel“ |
| 44 (und 25) | Cyborg 009: Call of Justice, Blu-ray-Premiere inklusive Film „009 Re:Cyborg“, 25.03.2027 (1082936, 1082972) | unklar, nicht angelegt | Der Bestand führt die Serie nur als drei Film-Titel (87481–87483, Folgen 1–12 aus drei Filmen); die Box umfasst alle drei Teile plus einen vierten Film. Welchem Titel die Disc gehörte, wäre geraten; der Artikel nennt keine Sprache. Der Termin steht damit nirgends im Bestand, ein Eintrag braucht erst einen Weg, eine Box mehreren Titeln zuzuordnen. |

Zusatzbefund zu den Nummern 38–40 der Tabelle oben: Der Leser ordnet „Sonic the Hedgehog“ (Artikel 1083096, Kinostart Teil 4) dem Titel 2263 („Sonic the Hedgehog: The Movie“, Anime-OVA von 1996) zu (`name-genau`). Der Artikel meint den Realfilm mit CGI-Figur; die Zuordnung ist falsch, ein Termin entsteht daraus nicht. Der Ausschlussweg `data/ausserhalb-umfang.yaml` führt „Sonic the Hedgehog“ und „Sonic the Hedgehog 2“ bereits mit Beleg; „Sonic the Hedgehog 3“ steht nicht auf `nicht-zugeordnet.json` und braucht keinen Eintrag.

## Bestandsabgleich für Disc- und TV-Zeilen (11.12.2026, N-170 aus N-156)

- **Befund N-156:** Der Vorschlagslauf zählte Disc- und TV-Zeilen als `offen/unklar` (`deutsch: unklar`: eine Disc-Tabelle nennt nie eine Sprache, eine TV-Guide-Zeile nur den Sender), obwohl der Bestand den Termin längst trug.
- **Regel (`discTvBestand` in `pipeline/lib/aussagen-abgleich.ts`):** „bestätigt (Bestand)“ = ein Release desselben Titels (Zuordnung), derselben Plattform (`disc`, `tv`) und desselben Tages; beim Fernsehen zusätzlich derselbe Sender (Groß-/Kleinschreibung und Leerraum egal, leerer Sender nie gleich). Als Tag des Releases gelten Starttag, beobachtete Folgentage (`schedule.observed`) und Sendungstage (`sendungen`). ±1 Tag ist kein Treffer. Die Disc-Tabelle nennt kein Produkt, das der Bestand führt: der Zusatz („Komplettbox“) wird nicht verglichen, ein Vorbehalt „Zusatz nicht aufgelöst“ hindert die Bestätigung nicht. Kein Treffer: die Zeile bleibt `nicht-abgeglichen` und offen/unklar (nie „neu“).
- **Urteil:** `brauchtMenschen` kennt `bestaetigtDurchBestand` (nur `disc`, `disc-verschoben`, `tv` mit Status `bekannt`); Streaming-Aussagen mit `unklar` bleiben offen.
- **Auffrischen:** Der Fingerabdruck schließt den Bestand aus, ein gespeicherter Vorschlag würde sonst nie neu bewertet. `frischeDiscTvAuf` gleicht die Disc- und TV-Vorschläge bei jedem Lauf gegen die heutigen Releases ab (Release weg: wieder offen).
- **Grenze:** Der Abgleich kennt nur die im Bestand eingetragenen Tage. Ein wöchentlicher Sender-Release ohne beobachteten Tag am Aussagetag (z. B. Wochenplan ohne `observed`) gilt nicht als Treffer; das Ableiten aus Wochentagen ist nicht gebaut.
- **Messung am Kopf (`aussagen.json` Stand 11.12.2026, 256 Aussagen):** offen/unklar vorher 77, nachher 62 (-15: 6 TV, 9 Disc). Die 23 unklaren Disc-/TV-Zeilen aus N-156 (14 TV, 9 Disc): 15 bestätigt; 8 TV bleiben (Elainas Reise und Solo Leveling ohne TV-Release im Bestand; Akame ga KILL! nur 16.11. beobachtet; YAIBA ohne beobachteten 11.12.; Pokémon Horizonte und Beyblade X ohne Bestandstag am 12.12.).

## Ablage der entschiedenen Aussagen und Ausschluss im Leser (13.12.2026, N-306 aus N-301)

- **Anlass:** Die Wochenwache meldete am 12.12. 47 offene Aussagen, davon hatte PR 6582 schon 43 entschieden. Der Leser kannte nur „offen/unklar“ (`offenOderUnklar`), keinen Erledigt-Marker; eine entschiedene Zeile blieb sieben Tage in der Zahl (`erstGesehen` nach dem Stichtag).
- **Ablage:** `data/sammelartikel-erledigt.json` führt je Aussage die Kennung (`aussageId`: Artikeladresse, Titel, Zusatz, Art, Anbieter), das Ergebnis (`uebernommen`, `verworfen`, `unklar`), den Beleg (PR oder Doku-Abschnitt) und den Tag der Entscheidung (`am`). `pipeline/lib/sammelartikel-erledigt.ts` liest sie; der Lauf (`fetch-sammelartikel.ts`) setzt `offenOderUnklar` abgelegter Vorschläge am Ende jedes Laufs auf `false` (`wendeErledigtAn`). Die Wochenwache liest nur dieses Feld und zählt abgelegte Aussagen deshalb nicht mehr. Ändert sich eine Aussage nach `am` (Feld `geaendert`), gilt der Eintrag nicht mehr und sie ist wieder offen. „Unklar“ ist ein Ergebnis: jemand hat gelesen und begründet, was fehlt; die Aussage braucht keine zweite Durchsicht, bis sie sich ändert. Einen Eintrag nimmt der Lauf nicht zurück: wer eine Aussage wieder öffnen will, löscht den Eintrag und setzt `offenOderUnklar` in `data/proposals/aussagen.json` von Hand zurück oder wartet auf eine Änderung der Aussage.
- **Eingetragen:** 47 Aussagen (28 übernommen, 12 verworfen, 7 unklar): die 43 der Tabelle aus PR 6582 (Nr. 0–42, Zuordnung der Zeilen über Titel und Reihenfolge in `aussagen.json`) und die 4 neuen Disc-Zeilen aus Artikel 1082936 aus PR 6684 (Burst Angel, Petals of Reincarnation, Snowball Earth übernommen, Cyborg 009 unklar).
- **Fehlzuordnung Sonic:** Der Wortvergleich war nicht zu locker, sondern der Name gleich: Das Romaji-Feld der OVA von 1996 (Titel 2263, `ohne-synchro.json`) heißt „Sonic★the★Hedgehog“; `normName` macht die Sterne zu Leerzeichen, daraus wird „sonic the hedgehog“ und damit ein genauer Treffer (`name-genau`) für den Realfilm von 2020. Ein Eintrag in `data/ausserhalb-umfang.yaml` hat bisher nur die Meldungsliste (`nicht-zugeordnet.json`) betroffen, nie den Leser. Jetzt prüft `ergebnisseZu` den Ausschluss vor der Zuordnung (`ausschlussFuer`: voller Name gleich, Schreibweise egal): Der Titel bekommt keine Zuordnung, `ausserhalb` trägt die Art („Realfilm mit CG-Figur …“), `offen.grund` lautet „außerhalb des Umfangs: …“, und `brauchtMenschen` ist `false`. `frischeAusschlussAuf` löst bereits gespeicherte Vorschläge von der falschen Zuordnung (der Lauf liest alte Artikel nicht neu). Mehrdeutige Namen ohne Eintrag bleiben unverändert offen („N Titel mit diesem Namen“). Nicht geprüft und nicht geändert: `pipeline/sammelartikel-poc.ts` und `tools/anime2you-luecken.ts` rufen `ergebnisseZu` weiter ohne Ausschlussliste auf. **Nachgeführt 13.12.2026 (N-332):** Beide laden jetzt `ausserhalbVonHand()` wie der Hauptlauf (`tools/anime2you-luecken.ts` lässt Ausgeschlossene aus der Lückenliste aus), und `ausschluss` ist Pflichtparameter von `ergebnisseZu` (kein Vorgabewert mehr); Prüfungen `check-sammelartikel-poc-ausschluss.ts` und `tools/anime2you-luecken.test.ts`.
- **Grenze:** Ein Titel ohne Eintrag in `data/ausserhalb-umfang.yaml` kann weiter einem Anime gleichen Namens zugeordnet werden (Sonic the Hedgehog 3: kein Eintrag, im Katalog heute kein Titel dieses Namens, die Aussage bleibt darum ohne Zuordnung).
