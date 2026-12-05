# Stichprobe der „Ohne-Weg“-Gründe (Stand 05.12.2026)

Auftrag: stichprobe-gruende-0512 · Ziel Volle Daten (Rang 1) · Rolle Analyst, keine Daten- oder Codeänderung.

## Ergebnis in drei Sätzen

- **JustWatch live war nicht prüfbar:** Der Abruf-Proxy dieser Sitzung blockt `apis.justwatch.com` (CONNECT → HTTP 403, Richtlinie, nicht umgangen). Der „aktuelle JustWatch-Stand DE“ fehlt für alle 33 Titel; ein 1. Probeabruf war der einzige.
- **Ersatzprüfung aus den Rohdaten im Repo** (JustWatch-Rohbefund `data/justwatch-audio.json` vom 10.–29.11., `data/disc-ausgaben.json`, Termine in `public/data/events.json`, Handbelege `data/dub-confirmed.yaml`, TMDB-Anbieter `data/tmdb-titles.json`): **31 stimmen, 0 falsch, 2 unklar.** Fehlerquote = 0 / 31 = **0 %** (95-%-Obergrenze bei 0 Fehlern in 31 Fällen ≈ 9 %, also kein Nachweis unter 5 %).
- **Vorbehalt:** Diese 0 % sagen nur, dass der Bau seine Regel auf seinen eigenen Rohdaten richtig anwendet. Ob JustWatch heute (nach dem 10.–29.11.) ein Angebot führt, ist **nicht gemessen**. Genau diese Klasse (veralteter Befund) ist die, die ein falscher Grund verstecken würde. Sie braucht einen Lauf mit JustWatch-Zugang (Daniels Rechner oder CI-Runner).

## Fundstellen und Methode

- Gründe je Titel: `public/data/ohne-weg.json` (Schlüssel = Titelkennung, Felder `reason`, `checkedAt`, `source`; Typ in `shared/ohne-weg.ts`), erzeugt in `pipeline/bau/13-13-ohne-weg.ts` über `pipeline/lib/ohne-weg.ts` (Zeilen 101 und 104) mit den Belegen aus `pipeline/lib/ohne-weg-belege.ts`. Bestand: 1.024 Einträge, davon `kein-angebot` 477, `nur-disc` 287, `abo-ohne-ton` 5 (dazu `nur-kauf` 151, `kein-dub` 43, `film-ohne-abo` 33, `angekuendigt` 14, `offen` 12, `abo-andere-staffel` 2).
- **Zufall:** mulberry32, **Startwert 512** (Skript im Scratchpad der Sitzung), Fisher-Yates je Grund über die Titel, die in `public/data/titles.json` stehen. Schichtung: `abo-ohne-ton` alle 5 (mehr gibt es nicht), `nur-disc` 14, `kein-angebot` 14 → **33 Titel**.
- **Prüfung je Titel** unabhängig vom Bau neu gerechnet (eigenes Skript, nicht `ohne-weg.ts`): (a) Titel hat in `titles.json` weder `streams` noch `watchLinks` mit `kind: stream`; (b) Rohbefund: bei `abo-ohne-ton` jedes Abo-Angebot mit nichtleerer Tonliste ohne `de`; bei `nur-disc`/`kein-angebot` kein Abo-Angebot, auch nicht in den Staffeln; (c) bei `nur-disc` eine erschienene Disc (voller Tag ≤ 05.12.2026) in `disc-ausgaben.json` oder als Disc-Termin; (d) Gegenprobe: TMDB-Anbieter, Handbeleg-Einträge (`available: false` bzw. `dub`), Termine anderer Plattformen.
- **Kennzeichen:** „stimmt“ = Rohdaten tragen den Grund, keine zweite Repo-Quelle widerspricht; „unklar“ = die Rohdaten tragen ihn nicht eindeutig oder eine zweite Quelle spricht dagegen; „falsch“ = Rohdaten widerlegen ihn (kam 0-mal vor). Spalte „Live-JW“ ist durchgehend **nicht geprüft**.

## Je Titel

Beleg-Kürzel: JW = `data/justwatch-audio.json["<Kennung>"]`, OW = `public/data/ohne-weg.json["<Kennung>"]`, DA = `data/disc-ausgaben.json["<Kennung>"]`, DC = `data/dub-confirmed.yaml`.

### abo-ohne-ton (5 von 5)

| Kennung | Titel | Befund (Rohdaten) | stimmt? | Beleg |
|---|---|---|---|---|
| 1050 | Bobobo-bo Bo-bobo | JW 29.11.: nur Crunchyroll und Crunchyroll-Amazon-Kanal, Ton `ja`; kein Deutsch | ja | JW[1050] |
| 2577 | Tom Sawyers Abenteuer | JW 19.11.: nur Filmtap (gratis), Ton `en`; Prime laut Handbeleg nicht vorhanden | ja | JW[2577]; DC Z. 11030–11035 (`available: false`) |
| 14513 | Magi: The Labyrinth of Magic | JW 19.11.: Crunchyroll `ja`, Crunchyroll-Kanal `en+ja`; Netflix laut Handbeleg ohne Folge | ja | JW[14513]; DC Z. 2585 ff. |
| 2544 | Familie Robinson | JW 11.11.: nur Filmtap (gratis), Ton `en`; Prime laut Handbeleg ohne Treffer | ja | JW[2544]; DC Z. 9334 ff. |
| 183423 | One Piece Log: Fish-Man Island Saga | JW 01.12.: nur ADN-Amazon-Kanal, `ja`. **Aber** 6 TV-Termine ProSieben MAXX ab 28.09. (`sichtung`), und der Handbeleg-Kommentar erwartet einen Joyn-Weg („über die JustWatch-Joyn-Liste erwartet“) | **unklar** | JW[183423]; events.json `auto-183423-tv-prosieben-maxx`; DC Z. 38426 |

### nur-disc (14)

Für alle 14: JW-Befund ohne Abo-Angebot (11 mal `ohneTreffer`, 3 mal gefundene Kennung mit 0 Angeboten, auch in den Staffeln), erschienene Disc, kein Stream/Stream-Link im Titel.

| Kennung | Titel | JW-Stand | erste erschienene Disc | stimmt? | Beleg |
|---|---|---|---|---|---|
| 98814 | Dimension W OVA | 12.11., ohne Treffer | 31.05.2019 | ja | JW, DA |
| 20695 | Sekai Seifuku: Operation „Neues Zvezda“ | 11.11., ohne Treffer | 09.10.2015 | ja | JW, DA |
| 21049 | ReLIFE | 19.11., Kennung ts42124, 0 Angebote in 2 Staffeln | 06.08.2020 | ja | JW, DA |
| 887 | The Candidate for Goddess: Kameraden | 29.11., ohne Treffer | 14.06.2002 | ja | JW, DA |
| 10019141 | Slime: Diablos Tagebuch | 19.11., ohne Treffer | 07.11.2025 (Staffel-3-Box) | ja* | JW, DA |
| 669 | Kujibiki Unbalance | 29.11., ohne Treffer | 04.10.2005 | ja* | JW, DA (aniSearch-Artikel 369 „Genshiken Gesamtausgabe“) |
| 448 | Tenjo Tenge OVA | 29.11., ohne Treffer; Prime-Suche ohne Treffer | 22.05.2006 | ja | JW, DA, DC Z. 10802 ff. |
| 10006990 | Black Butler 2: Making of | 18.11., ohne Treffer | 27.01.2012 | ja* | JW, DA |
| 21007 | Wolf Girl & Black Prince: Misstrauen – Happening Kiss | 11.11., ohne Treffer | 28.07.2017 | ja | JW, DA |
| 10076 | Kämpfer: Für die Liebe | 10.11., ohne Treffer | 29.03.2013 | ja | JW, DA |
| 127863 | Bear Bear Bear Kuma! Special: Der Bärdam | 20.11., ohne Treffer | 21.04.2022 | ja | JW, DA |
| 210 | Ranma 1/2 (1989) | 19.11., Kennung ts20738, 0 Angebote in 7 Staffeln | 29.10.2003 | ja | JW, DA |
| 10013220 | Bikini Warriors: „Auch abseits der Figuren …“ | 18.11., ohne Treffer | 16.11.2018 (eine zweite Ausgabe 10.12.2026 zählt nicht) | ja* | JW, DA |
| 1533 | Wedding Peach | 19.11., Kennung ts22336, 0 Angebote in 2 Staffeln | 27.02.2015 | ja | JW, DA |

\* Die Disc ist eine Box der Hauptserie oder eine Sammelausgabe, in der das Special liegt. Das Special selbst kann dort enthalten sein, ohne dass es eine eigene Ausgabe gäbe. Falsch ist der Grund damit nicht (kein Stream gefunden, Disc existiert), die Disc-Zuordnung ist aber bei Specials unsauberer als bei Serien.

### kein-angebot (14)

Für alle 14: frischer JW-Befund „ohne Treffer“ (11.–29.11., unter 28 Tagen), kein Abo-Angebot, kein Stream-Weg im Titel.

| Kennung | Titel | Namens-Kandidat in JW (`namenTreffer`) | stimmt? | Beleg |
|---|---|---|---|---|
| 10003453 | Wundersame Geschichten (1988) | „Neue Geschichten vom Pumuckl“ 2023, fremd | ja | JW |
| 120892 | Grisaia: Phantom Trigger – Stargazer (Film 2020) | „Grisaia Phantom Trigger“ (tmdb 601980), fremd. TMDB nennt für unsere tmdb-Kennung Prime/Aniverse-Flatrate; laut Handbeleg gehört diese Prime-Kachel zu „The Animation“ (99470), deutsch gibt es nur dieses, Stargazer nicht | ja (Grund eher „kein Dub“ als „kein Angebot“) | JW; DC Z. 12113–12115 (Umhängung 19.09.); OW[99470] hat Weg |
| 13215 | Das Leben des Budori Gusko (Film) | „Das Leben des Brian“, fremd; Disc 2015/2018 erschienen, deshalb eigentlich `nur-disc` | ja (Grund ungenau) | JW, DA |
| 7845 | Setons Welt der Tiere | „Animal Farm“ 1954, fremd | ja | JW |
| 2789 | B-Daman | „B: The Beginning“ 2018, fremd | ja | JW |
| 1822 | The Hakkenden (OVA 1990) | „Hua Mulan“ 2020, fremd; Disc erschienen | ja (Grund ungenau) | JW, DA |
| 7625 | Hobberdy Dick | kein Kandidat | ja | JW |
| 165557 | Kaguya-sama: Ishigami Yu möchte sich unterhalten | kein Kandidat; Crunchyroll-Katalog laut Handbeleg ohne dieses Special | ja | JW; DC Z. 14200 ff. |
| 4060 | Grimms Märchen (1987) | „Hänsel und Gretel“ 1954, fremd | ja | JW |
| 152 | Solty Rei | „Mushoku Tensei“ 2021, fremd; Disc erschienen | ja (Grund ungenau) | JW, DA |
| 13709 | Afro Samurai the Movie | „Afro Samurai“ (Serie, 2007, tmdb 19544): **gleiche Reihe**, der Film könnte dort mitgeführt sein | **unklar** | JW[13709] |
| 4439 | Judo Boy | „Good Boy“ 2026, fremd | ja | JW |
| 1157 | Final Fantasy: Unlimited | „Final Fantasy – Die Mächte in dir“ (Film 2001), fremd; Disc erschienen | ja (Grund ungenau) | JW, DA |
| 8494 | Samurai Express | „Last Samurai“, fremd | ja | JW |

## Fehlerquote

| Grund | Stichprobe | stimmt | falsch | unklar | Fehlerquote (falsch / (stimmt+falsch)) |
|---|---|---|---|---|---|
| abo-ohne-ton | 5 | 4 | 0 | 1 | 0 % (0 von 4) |
| nur-disc | 14 | 14 | 0 | 0 | 0 % (0 von 14) |
| kein-angebot | 14 | 13 | 0 | 1 | 0 % (0 von 13) |
| **gesamt** | **33** | **31** | **0** | **2** | **0 % (0 von 31)** |

Die Schwelle „> 5 % falsch“ ist nicht überschritten, eine Ursachenanalyse je falschem Fall entfällt. Die zwei unklaren Fälle sind oben begründet.

## Was die Gesamtmenge zusätzlich zeigt (Rohdaten, kein Abruf)

Gleiche Gegenprobe über **alle** 769 Einträge der drei Gründe (Skript im Scratchpad, Stand `5731f24f`/`origin/zug`):

- Kein Titel der drei Gründe hat in `titles.json` einen Stream-Weg (0 von 769).
- `abo-ohne-ton`: alle 5 erfüllen die Regel auf den Rohdaten. `nur-disc` und `kein-angebot`: bei keinem steht im Rohbefund ein Abo-Angebot.
- **TMDB widerspricht bei 6 `kein-angebot`:** 441 (Utena-Film, ADN-Flatrate), 21190 (The Perfect Insider, Crunchyroll-Flatrate), 120892 (Stargazer, siehe oben, geklärt), 137612 / 204584 / 204585 (Crown Handler 3/5/6, Crunchyroll-Amazon-Kanal-Flatrate; die Handliste `data/shop-wege-falsches-ziel.yaml` betrifft nur maxdome/freenet). Ob diese Angebote deutschen Ton tragen, sagt TMDB nicht; Daniels Regel „nichts behaupten, was nicht belegt ist“ lässt sie als offene Prüffälle. **5 Titel, zu prüfen** (1 % von 477).
- **`nur-disc` 8460 (Mirai Nikki OVA 2):** `data/justwatch-audio.json` trägt `verfehltAm: 2026-11-20` mit der Kennung der Hauptserie (ts22232); `jwOhneStream` (`ohne-weg-belege.ts`) lässt einen verfehlten Befund nicht gelten. Der Eintrag in `ohne-weg.json` ist nach den heutigen Rohdaten nicht mehr belegt, also unklar. Hinweis auf eine Lücke zwischen Bau-Zeitpunkt und Rohdaten, nicht auf einen falschen Weg.
- 7 `nur-disc` (1023, 3609, 6855, 9032, 20801, 21852, 102501) stützen sich allein auf Disc-**Termine** (`events.json`), nicht auf `disc-ausgaben.json`; das lässt die Regel zu (`discErschienen`), die Termine zeigen erschienene Daten (zuletzt 15.11.2026 bei 20801).
- 148 `kein-angebot` haben eine erschienene Disc und wären mit einem sauberen Befund `nur-disc`; sie stehen auf `kein-angebot`, weil JustWatch einen fremden Namenskandidaten nennt (376 von 477). Die Wegaussage ist dieselbe; die Aufschlüsselung der Gründe ist hier gröber, als sie sein könnte.

## Vorschlag (nicht gebaut)

1. **Live-Lauf mit JustWatch-Zugang** über denselben Weg wie `pipeline/fetch-justwatch-audio.ts` (GraphQL, Pause ≥ 1 s) für dieselben 33 Kennungen plus die 6 TMDB-Widersprüche und 8460. Erst das beantwortet die Frage des Auftrags („veraltet?“). Aufwand: etwa 80–100 Abrufe, im Budget.
2. **Prüffälle nacharbeiten:** 183423 (Joyn-Weg über ProSieben MAXX/JustWatch-Joyn-Liste fehlt?), 13709 (Afro Samurai-Reihe), die 5 TMDB-Widersprüche und 8460.
3. Folgefrage an die Bauweise, nicht an Daten: `kein-angebot` bei vorhandener Disc könnte `nur-disc` heißen, wenn der Namenskandidat erkennbar fremd ist (Jahr/Typ weichen ab).

## Verbrauch

- GitHub-REST: 0 Abrufe für die Analyse; das Einreichen über `tools/pr-einreichen.sh` kommt dazu und steht in der Abschlussmeldung.
- JustWatch: **1** Abruf (Proxy-403), danach eingestellt. Kein D1, keine Abrufe bei amazon.de/primevideo.com, aniSearch, fernsehserien.de, wunschliste.de, joyn.

Auftrag: stichprobe-gruende-0512
