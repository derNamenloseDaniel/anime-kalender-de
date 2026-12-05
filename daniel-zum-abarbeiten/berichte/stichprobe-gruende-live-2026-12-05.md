# Live-Gegenprobe der „Ohne-Weg“-Gründe gegen JustWatch (05.12.2026)

Auftrag stichprobe-gruende-live-0512, Rolle Analyst. Basis: Bericht `stichprobe-gruende-2026-12-05.md` (33 Titel). Abruf am 05.12.2026 ca. 11:05–11:07 (Uhr des Rechners) von Daniels IP, `apis.justwatch.com/graphql`, dieselbe Anfrage wie `pipeline/fetch-justwatch-audio.ts` (popularTitles, offers, Staffeln; DE/de). Verbraucht: **41 von 45** JustWatch-Abrufen (33 Erstabruf je Titel mit Titelname, 8 Wiederholungen mit Kurzname), 0 GitHub-Abrufe. Pause 1,6 s. Rohausgaben: Scratchpad `jw-live-an/` und `jw2/`.

## Ergebnis

**Stimmt 28, falsch 0, unklar 5. Fehlerquote live = 0 / 28 = 0 %** (95-%-Obergrenze bei 0 in 28 etwa 10 %). Heute führt JustWatch DE für keinen der 33 Titel ein eigenes Abo-Angebot (FLATRATE/ADS/FREE/FAST) mit deutschem Ton. Die Klasse „Befund veraltet“ ist damit in dieser Stichprobe nicht aufgetreten.

Methode: je Titel eine Suche nach Titelname; „Treffer“ = JustWatch-Eintrag mit der gespeicherten TMDB-Kennung (`data/justwatch-audio.json`) bzw. eindeutig gleichnamig. Ohne gespeicherte Kennung: nur Treffer gleichen Namens und Jahres zählen; fremde Titel (z. B. „Das Leben des Brian“) zählen nicht. Abo-Spalte = Anbieter/Art/Ton aus Titel- und Staffelangeboten. Nur Abruf, keine Prüfung der Anbieterseiten selbst.

## Je Titel

| Kennung | Titel | Grund | JustWatch heute | Urteil | Beleg |
|---|---|---|---|---|---|
| 1050 | Bobobo-bo Bo-bobo | abo-ohne-ton | Crunchyroll + CR-Amazon, Ton `ja` | stimmt | ts1075 |
| 2577 | Tom Sawyers Abenteuer | abo-ohne-ton | Filmtap FREE, `en` | stimmt | ts9771 |
| 14513 | Magi: The Labyrinth of Magic | abo-ohne-ton | CR `ja`, CR-Amazon `en+ja` | stimmt | ts27586 |
| 2544 | Familie Robinson | abo-ohne-ton | Filmtap FREE, `en` | stimmt | ts20469 |
| 183423 | One Piece Log: Fish-Man Island Saga | abo-ohne-ton | ADN-Amazon FLATRATE, `ja` (kein Joyn, kein de) | **stimmt** (siehe unten) | ts452442 / „One Piece Log: Fish-Man Island Saga“ 2024 |
| 98814 | Dimension W OVA | nur-disc | kein eigener Eintrag; Serie „Dimension W“ (2016) CR `de+en+ja` | unklar | Serie tmdb 65712 |
| 20695 | Sekai Seifuku: Operation „Neues Zvezda“ | nur-disc | kein Treffer (nur fremde Titel) | stimmt | Suche „Sekai Seifuku“ |
| 21049 | ReLIFE | nur-disc | ts42124, 0 Angebote | stimmt | ts42124 |
| 887 | The Candidate for Goddess: Kameraden | nur-disc | kein Treffer | stimmt | Suche „Candidate for Goddess“ |
| 10019141 | Slime: Diablos Tagebuch | nur-disc | kein eigener Eintrag; Hauptserie CR `de`, „Schleim-Tagebücher“ CR `de` | unklar | tmdb 132449, 118541 |
| 669 | Kujibiki Unbalance | nur-disc | 0 Treffer (beide Suchen) | stimmt | Suche „Kujibiki“ |
| 448 | Tenjo Tenge OVA | nur-disc | „Tenjo Tenge“ (2004), 0 Angebote | stimmt | tmdb 34732 |
| 10006990 | Black Butler 2: Making of | nur-disc | kein eigener Eintrag; Serie „Black Butler“ CR `de` | unklar | tmdb 50712 |
| 21007 | Wolf Girl & Black Prince: Misstrauen – Happening Kiss | nur-disc | kein eigener Eintrag; Serie (2014) Aniverse-Amazon `de+ja` | unklar | tmdb 68960 |
| 10076 | Kämpfer: Für die Liebe | nur-disc | „Kämpfer“ (2009), 0 Angebote | stimmt | tmdb 36025 |
| 127863 | Bear Bear Bear Kuma! Special: Der Bärdam | nur-disc | Serie „Kuma Kuma Kuma Bear“ CR `en+ja`; Special nicht gelistet | stimmt | tmdb 97782 |
| 210 | Ranma 1/2 (1989) | nur-disc | ts20738, 0 Angebote | stimmt | ts20738 |
| 10013220 | Bikini Warriors: „Auch abseits der Figuren …“ | nur-disc | Serie „Bikini Warriors“ nur CR-Amazon `en+ja`; Special nicht gelistet | stimmt | tmdb 70716 |
| 1533 | Wedding Peach | nur-disc | ts22336, 0 Angebote | stimmt | ts22336 |
| 10003453 | Wundersame Geschichten (1988) | kein-angebot | kein Treffer (nur Fremdtitel) | stimmt | Suche |
| 120892 | Grisaia: Phantom Trigger – Stargazer | kein-angebot | „Grisaia Phantom Trigger“ (2019, tmdb 1437756) Prime/Aniverse `de`; Stargazer (tmdb 779019) nicht gelistet | stimmt (Prime-Kachel gehört laut Handbeleg zu „The Animation“) | DC-Umhängung 19.09. |
| 13215 | Das Leben des Budori Gusko (Film) | kein-angebot | kein Treffer | stimmt | Suche |
| 7845 | Setons Welt der Tiere | kein-angebot | kein Treffer | stimmt | Suche |
| 2789 | B-Daman | kein-angebot | kein Treffer | stimmt | Suche |
| 1822 | The Hakkenden (OVA 1990) | kein-angebot | kein Treffer | stimmt | Suche |
| 7625 | Hobberdy Dick | kein-angebot | kein Treffer | stimmt | Suche |
| 165557 | Kaguya-sama: Ishigami Yu möchte sich unterhalten | kein-angebot | kein eigener Eintrag; Serie „Kaguya-sama“ CR `de` | unklar | tmdb 83121 |
| 4060 | Grimms Märchen (1987) | kein-angebot | kein Treffer („Grimms Notes“ CR `ja` ist fremd) | stimmt | Suche |
| 152 | Solty Rei | kein-angebot | kein Treffer | stimmt | Suche |
| 13709 | Afro Samurai the Movie | kein-angebot | Serie (2007) und „Resurrection“ (2009): nur CR `en`; kein Filmeintrag | **stimmt** | tmdb 19544, 14711 |
| 4439 | Judo Boy | kein-angebot | kein Treffer | stimmt | Suche |
| 1157 | Final Fantasy: Unlimited | kein-angebot | kein Treffer (Film 2001 fremd) | stimmt | Suche |
| 8494 | Samurai Express | kein-angebot | kein Treffer | stimmt | Suche |

## Die zwei unklaren des Vorberichts

- **183423 One Piece Log: Fish-Man Island Saga: stimmt.** JustWatch führt genau diesen Titel (ts452442) heute nur mit ADN-Amazon-Channel, Ton `ja`. Kein Joyn-Angebot, kein deutscher Ton. Hinweis: die Hauptserie „One Piece“ hat Disney+ `de`, das ist ein anderer Eintrag. Die 6 TV-Termine ProSieben MAXX bleiben getrennt zu bewerten (nicht Abo). Offen: Der JW-TMDB-Wert 277698 weicht von der gespeicherten 334601 ab (nicht weiter verfolgt, Name und Pfad stimmen).
- **13709 Afro Samurai the Movie: stimmt.** Kein Filmeintrag; die Serie und „Resurrection“ (der eigentliche Film) stehen nur mit CR-Ton `en`. Auch unter der Reihe also kein deutscher Ton.

## Die 5 unklaren heute

98814, 10019141, 10006990, 21007, 165557: Für Special/OVA gibt es keinen eigenen JustWatch-Eintrag, die Hauptserie hat aber ein Abo mit `de`. Ob die Zusatzfolge dort mitläuft, sagt JustWatch nicht; dazu brauchte es die Anbieterseite (CR, Aniverse). Zwei Belege sprechen für „nein“: der Handbeleg zu 165557 (CR-Katalog ohne das Special, DC Z. 14200 ff.) und die erschienenen Discs als Quelle der Specials. Wahrscheinlich stimmen alle fünf, nicht belegt.

## Falsche Fälle

Keine; daher keine Ursachenanalyse. Zur nächsten Nacharbeit (keine Behauptung eines Fehlers): die Klasse „Special/OVA ohne eigenen JW-Eintrag, Hauptserie mit de-Abo“ wird vom Bau über die Nebenreihe geführt; ihre Prüfung läge bei der Anbieterliste (CR/Aniverse), nicht bei JustWatch.
