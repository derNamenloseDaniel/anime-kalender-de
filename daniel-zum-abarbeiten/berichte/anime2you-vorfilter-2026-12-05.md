# Anime2You: Vorfilter-Messung (Stand 05.12.2026)

**Urteil: Ein Vorfilter nach Überschrift taugt nicht.** „Nur Titeltreffer“ ließe 54,3 % der gemessenen Artikel weg (T+: 46,9 %), verwürfe dabei aber 49,6 % (T+: 41,3 %) der Artikel, aus denen Claude Vorschläge zieht – darunter 52 Fälle, in denen der Vorschlagstitel nicht im Bestand steht (meist angekündigte Neuheiten). „Titel oder Schlüsselwort (K1)“ verliert noch 27,5 %; erst mit Plattform- und Terminwörtern (K2) sinkt der Verlust auf 1,4 %, und dann spart der Filter nur 2,2 %. Die Überschrift trennt wirksame und leere Artikel nicht, weil **59,8 % aller von Claude gelesenen Artikel mindestens einen Vorschlag liefern**. Einzig eine Negativliste für Handels-Aktionen (Rabatt, Sale, Black Friday …) verlor in der Messung einen von 349 wirksamen Artikeln und sparte 27 von 65 leeren (≈ 6,5 % der Lesungen, saisonal überhöht).

Messbasis: Repo-Stand `data/proposals/anime2you-extraktion.json` und `anime2you.json` (main `01f73b40`, auf `zug` `88f3eef7` byte-gleich), Bestand `public/data/titles.json` (2926 Titel) + `synonyme.json` + `cartoons.json`. Keine Abrufe bei anime2you.de.

## Begriffe

- **Gelesen** = Einträge in `extraktion.json` → `gelesen` (701). Davon 102 „kein Deutschland-Bezug“ (nie an Claude, vom Feedfilter) und 4 „von Hand gelesen“. **Basis dieses Berichts: 595 Artikel, die Claude im Workflow las** (74 je Woche, 2026-10-11–2026-12-05).
- **Wirksam** = mindestens ein Vorschlag (`gelesen[id].vorschlaege > 0`). Das ist eine Obergrenze: ein Vorschlag wird erst durch einen Handeintrag zum Termin. Zweitmaß **übernommen** = die Artikel-ID wird irgendwo sonst im Repo zitiert (`data/*.yaml`, `data/*.json`, `public/data`; nicht in `data/proposals/`). Auch das ist unscharf (zitiert auch der Meldungsweg, nicht nur die Claude-Lesung), also eine zweite Näherung, kein Beweis.
- **Titeltreffer T strikt** = der normalisierte Überschrift-Text (klein, ä→ae, Satzzeichen weg, Wortfolge) enthält einen Bestandsnamen (`titleDe`, `titleEn`, `titleRomaji`, Synonyme, Cartoon-Titel; mindestens 5 Zeichen). **T+** nimmt zusätzlich den Namen ohne führendes „The/Der/Die/Das“ und den Teil vor „:“ bzw. „–“ hinzu (so trifft „Apothecary Diaries“ den Bestandstitel „The Apothecary Diaries“).
- **K1** = Schlüsselwörter aus dem Auftrag: Synchro, synchron, deutsch, Simulcast, Disc, Blu-ray, DVD, Kino/Kinostart, Dub. **K2** = K1 + Plattformen/Händler (Netflix, Crunchyroll, ADN, Prime, Disney, ProSieben, aniverse, AKIBA PASS, polyband, KSM …) + Terminwörter (Termin, Start, Staffel, Folge, Episode, Neuzugang, Lizenz, Adaption, Teaser, Trailer, verschoben, erscheint, ab sofort, vorbestell, Neuheit, Fortsetzung, Film …).

## Messung 1: Artikel ohne Wirkung

| Menge | Artikel | ohne jeden Vorschlag | Anteil |
|---|---|---|---|
| Gelesen gesamt (inkl. 106 nicht im Workflow an Claude) | 701 | 345 | 49,2 % |
| **Von Claude gelesen (Basis)** | 595 | **239** | **40,2 %** |

Von den 239 leeren zitiert das Repo 11 an anderer Stelle (Meldungsweg), (auch der Meldungsweg zitiert Artikel; Näheres nicht geprüft). Umgekehrt: 107 von 595 Artikeln (18,0 %) sind irgendwo im Repo zitiert; die übrigen 82,0 % haben (bisher) keine nachweisbare Spur im Datensatz. Die Obergrenze jedes Vorfilters ist damit **40,2 %** der Lesungen (wenn man nur Artikel ohne Vorschlag auslassen will) oder **82,0 %** (wenn man nur Artikel mit Datenspur behalten will; unerreichbar scharf).

## Messung 2: Titeltreffer im Bestand

Die Überschrift ist nur für 414 von 595 Artikeln im Repo erhalten (`gelesen` speichert nur ID, Tag, Anzahl). Herkunft: Vorschlagsdatensatz 339, Feed-Scrape `anime2you.json` 74, Adress-Slug (Bindestriche→Leerzeichen) 1; **181 ohne Überschrift** (davon 7 wirksam, 174 leer). Gemessen wird auf den 414 mit Überschrift (349 wirksam, 65 leer).

| Überschrift … | strikt | T+ |
|---|---|---|
| mit Titeltreffer im Bestand | 189 (45,7 %) | 220 (53,1 %) |
| **ohne Titeltreffer** | **225 (54,3 %)** | **194 (46,9 %)** |
| davon wirksam | 173 von 349 (49,6 %) | 144 von 349 (41,3 %) |

Warum so viele wirksame ohne Treffer: (a) **neue Titel** (Ankündigungen, „Episodenanzahl von »X« steht fest“, „Crunchyroll zeigt »X« im Simulcast“): 52 der 144 Falsch-Negativen von T+ nennen einen Titel, der noch nicht im Bestand steht; (b) Sammelartikel (Plattform-Listen, Disc-Neuheiten, TV-Guide) nennen die Titel nur im Text, nicht in der Überschrift; (c) Kurzformen („Avatar“ statt „Avatar: Die sieben Häfen“, „TenSura“).

## Messung 3: Kreuztabelle (gemessene 414 Artikel)

„weiter“ = der Filter gäbe den Artikel an Claude, „weg“ = Claude läse ihn nicht. **Falsch-Negativ** = wirksamer Artikel, der wegfiele. **Erspart** = leerer Artikel, der wegfiele.

| Filter | wirksam weiter | wirksam weg (**FN**) | leer weiter | leer weg (**erspart**) | Lesungen gespart insgesamt | übernommene Artikel verloren |
|---|---|---|---|---|---|---|
| T strikt | 176 | **173** (49,6 %) | 13 | **52** (80,0 %) | 225/414 (54,3 %) | 50 von 107 |
| T+ (Varianten) | 205 | **144** (41,3 %) | 15 | **50** (76,9 %) | 194/414 (46,9 %) | 44 von 107 |
| T+ oder K1 | 253 | **96** (27,5 %) | 22 | **43** (66,2 %) | 139/414 (33,6 %) | 23 von 107 |
| T+ oder K2 | 344 | **5** (1,4 %) | 61 | **4** (6,2 %) | 9/414 (2,2 %) | 0 von 107 |
| Handelsliste H2 (Negativ) | 348 | **1** (0,3 %) | 38 | **27** (41,5 %) | 28/414 (6,8 %) | 1 von 107 |

Hochrechnung auf die 595 Lesungen (Annahme: die 181 Artikel ohne Überschrift verhalten sich wie die gemessenen; die gemessenen leeren stammen aber allein aus dem Feed-Scrape der letzten ~45 Tage, mit Black-Friday-Häufung – Verzerrung nach oben für Handels-Filter, unbekannt sonst): „T+ oder K2“ erspart rund 2 % ≈ 2 Lesungen/Woche, „T+ oder K1“ 34 %, „T+“ 47 % – aber diese beiden verwerfen 27,5 % bzw. 41,3 % der wirksamen Artikel (die „Ersparnis“ besteht überwiegend aus verlorener Wirkung, nicht aus erledigter Leerarbeit).

Handelsliste H2 (Rabatt, Sale, Black Friday/Week, reduziert, Sonderpreis, Wundertüte, Abo-Preise, „NN %“, 3-für-2): trifft 28 Artikel, davon 27 leer und 1 wirksam (1075500 „polyband-Aktion: »Madoka Magica«-Komplettbox zum Sonderpreis“). Beispiele der gesparten Lesungen: „AniMoon startet neue Online-Rabattaktion zur MEX 2026“, „19,99 Euro pro Staffel: polyband startet große »Pokémo…“, „Bis zu 92 % Rabatt: AKIBA PASS SHOP startet großen Hal…“, „AniMoon-Angebot: RomCom-Serie »Toradora!« zum Sonderpr…“, „Thalia startet große Rabattaktion mit zahlreichen Anim…“, „Große Anime-Rabattaktion mit Serien und Filmen bei Ama…“ …

## Falsch-Negativ-Liste: wirksame Artikel, die „T+“ verlöre (144, einzeln)

144 von 349 wirksamen Artikeln mit Überschrift. „Titel“ = Titel des Claude-Vorschlags gegen den heutigen Bestand: **NEU** = kein Vorschlagstitel im Bestand (angekündigter/neuer Titel), „im Bestand“ = Treffer nur über den Vorschlagstitel, nicht über die Überschrift, „NEU“ ist ein Namensurteil (kein Bestandsname passt); einzelne Fälle sind abweichende Schreibweisen eines vorhandenen Titels (z. B. „Rascal Does Not Dream of a Dear Friend“, „Fate/stay night: Heaven’s Feel“ – nicht per ID geprüft). „n/a“ = Vorschläge nicht mehr im Bestand gespeichert (Zähler in `gelesen` bleibt). Spalte „rettet“: welcher Schlüsselwort-Filter den Artikel doch durchließe. Zusammenfassung: **NEU 52**, im Bestand 85, n/a 7; K1 rettet 48, K2 rettet 139; übernommene Artikel darunter: 40.

### Neue Titel (noch nicht im Bestand) – 52 Fälle

| Artikel | Überschrift | Art | Titel | Vorschlagstitel | rettet | übernommen |
|---|---|---|---|---|---|---|
| 1058396 | Netflix lizenziert »Go with the Clouds, North-by-Northwest« + Teaser | ankuendigung | NEU | Go with the Clouds, North-by-Northwest | K2 |  |
| 1058501 | Starttermin des Fantasy-Anime »Magical Buffs« + Trailer | ankuendigung | NEU | Magical Buffs | K2 | ja |
| 1058507 | Erster Teaser zu »Everyone’s Darling Has a Secret« + Visual | ankuendigung | NEU | Everyone’s Darling Has a Secret | K2 |  |
| 1058533 | Action-Webtoon »The Boxer« erhält Anime-Adaption + Teaser | ankuendigung | NEU | The Boxer | K2 |  |
| 1058556 | »Teenage Mercenary« startet im nächsten Jahr + Teaser | ankuendigung | NEU | Teenage Mercenary | K2 |  |
| 1058567 | »The Remarried Empress« erhält eine Anime-Adaption + Teaser | ankuendigung | NEU | The Remarried Empress | K2 |  |
| 1059052 | Crunchyroll will rund 15 Webtoons als Anime umsetzen | ankuendigung | NEU | The Remarried Empress; The Boxer; Teenage Mercenary | K2 |  |
| 1059180 | »Bunny Girl Senpai«-Figur von Mai Sakurajima erhält Neuauflage | kino | NEU | Rascal Does Not Dream of a Dear Friend | – |  |
| 1059356 | Start des »Ghost of Tsushima«-Anime auf 2028 verschoben | pause | NEU | Ghost of Tsushima: Legends | K2 |  |
| 1059957 | Neuer Teaser zu »SSS-Class Revival Hunter« + Visual | ankuendigung | NEU | SSS-Class Revival Hunter | K2 | ja |
| 1060100 | Episodenanzahl von »Nia Liston: The Merciless Maiden« steht fest | start | NEU | Nia Liston: The Merciless Maiden | K2 |  |
| 1060835 | Episodenanzahl von »The Cold Sato-san is Only Sweet to Me« | start | NEU | The Cold Sato-san is Only Sweet to Me | K2 |  |
| 1061843 | Episodenanzahl von »Even Though I'm a Super Timid Noble Girl« | start | NEU | Even Though I’m a Super Timid Noble Girl | K2 |  |
| 1062104 | ProSieben FUN wiederholt »Magical Girl Special Ops Asuka« | start+sprachfassung | NEU | Magical Girl Special Ops Asuka | K2 |  |
| 1062310 | Episodenanzahl von »Romelia War Chronicle« steht fest | start | NEU | Romelia War Chronicle | K2 |  |
| 1062322 | Episodenanzahl des Fantasy-Anime »Magical Explorer« | start | NEU | Magical Explorer | K2 |  |
| 1062868 | »Zu spicy«: Neue Anime-Serie fliegt von Streaming-Plattform | abgang+start | NEU | Now That I Can Control Reality with a Mouse Cursor, I'm Gonna Click A… | K2 |  |
| 1062951 | Crunchyroll zeigt »Bless« im Simulcast + Teaser | start | NEU | Bless | K1 K2 | ja |
| 1062965 | Episodenanzahl von »FX Fighter Kurumi-chan« steht fest | start | NEU | FX Fighter Kurumi-chan | K2 |  |
| 1062972 | Episodenanzahl der zweiten »Sasaki and Peeps«-Staffel | start | NEU | Sasaki and Peeps | K2 |  |
| 1064033 | Episodenanzahl der Fantasy-Serie »The World’s Strongest Witch« | start | NEU | The World’s Strongest Witch | K2 |  |
| 1065171 | Episodenanzahl von »I’m Looking for a Zombie« steht fest | start | NEU | I’m Looking for a Zombie | K2 |  |
| 1065659 | HBO Max nimmt Original-Serie »Lazarus« ins Programm | start | NEU | Lazarus | – |  |
| 1065761 | Neue Figur von Empee aus »Magic Repo Man« vorgestellt | start | NEU | Magic Repo Man: Dumped by My Party, I’ll Cash In With a Cute Support … | – |  |
| 1066021 | Sechste »I’m Looking for a Zombie«-Episode erscheint später | pause | NEU | I’m Looking for a Zombie | K2 |  |
| 1066118 | Start des zweiten Teils von »Romelia War Chronicle« steht fest | start | NEU | Romelia War Chronicle | K2 | ja |
| 1067332 | Episodenanzahl des Fantasy-Anime »Suikoden« steht fest | start | NEU | Suikoden | K2 |  |
| 1068059 | Prime Video nimmt zwei Anime-Serien auf Deutsch ins Programm | sprachfassung | NEU | Pet | K1 K2 | ja |
| 1068262 | Neue »Young Ladies Don’t Play Fighting Games«-Figur von Mio Yorue enthüllt | start | NEU | Young Ladies Don’t Play Fighting Games | – |  |
| 1068798 | Konkreter Termin der Anime-Adaption von »BLESS« + Trailer | start | NEU | BLESS | K2 |  |
| 1068809 | Konkreter Termin des Isekai-Anime »Gacha Girls Corps« + Visual | start | NEU | Gacha Girls Corps | K2 |  |
| 1068991 | Neue Teaser zum Netflix-Anime »Bride of the Barrier Master« + Visuals | ankuendigung | NEU | Bride of the Barrier Master | K2 |  |
| 1069191 | Siebte »Reborn as a Goblin«-Episode verschoben + Recap | pause | NEU | Reborn as a Goblin | K2 |  |
| 1069203 | Netflix zeigt Slice-of-Life-Anime »Hirayasumi« im Simulcast + Teaser | ankuendigung | NEU | Hirayasumi | K1 K2 | ja |
| 1070169 | Neuer Teaser zum Fantasy-Anime »SSS-Class Revival Hunter« + Visual | ankuendigung | NEU | SSS-Class Revival Hunter | K2 |  |
| 1070197 | Zwei neue Teaser zu »Red Riding Hood: A Detective Story« + Visual | start | NEU | Red Riding Hood: A Detective Story | K2 |  |
| 1070341 | Crunchyroll zeigt zweite »Medaka Kuroiwa«-Staffel im Simulcast | ankuendigung | NEU | Medaka Kuroiwa is Impervious to My Charms | K1 K2 | ja |
| 1071954 | Neuer Teaser zum Netflix-Anime »Bride of the Barrier Master« | ankuendigung | NEU | Bride of the Barrier Master | K2 |  |
| 1072174 | Netflix ersetzt Originalsongs in deutscher »KPop Demon Hunters«-Fassung | sprachfassung | NEU | KPop Demon Hunters | K1 K2 |  |
| 1072182 | Erster Trailer zur zweiten »Skip and Loafer«-Staffel + Visual | start | NEU | Skip and Loafer | K2 |  |
| 1072519 | Konkreter Termin von »The Eternal Fool’s Words of Wisdom« + Trailer | ankuendigung | NEU | The Eternal Fool’s Words of Wisdom | K2 |  |
| 1073401 | Episodenanzahl der zweiten »A Returner’s Magic Should Be Special«-Staffel | start+sprachfassung | NEU | A Returner’s Magic Should Be Special | K2 |  |
| 1073412 | Episodenanzahl von »So What’s Wrong with Getting Reborn as a Goblin?« | start | NEU | So What’s Wrong with Getting Reborn as a Goblin? | K2 |  |
| 1073937 | Episodenanzahl von »A Tale of the Secret Saint« steht fest | start | NEU | A Tale of the Secret Saint | K2 |  |
| 1074258 | Episodenanzahl des Fantasy-Anime »Magic Repo Man« steht fest | start | NEU | Magic Repo Man | K2 |  |
| 1074561 | Termin des Netflix-Anime »Bride of the Barrier Master« + Trailer | ankuendigung | NEU | Bride of the Barrier Master | K2 |  |
| 1074967 | Start des zweiten Parts der dritten »Link Click«-Staffel + Visual | ankuendigung | NEU | Link Click | K2 |  |
| 1075095 | Zweite »The Girl Downstairs«-Staffel erscheint früher + Teaser | sprachfassung | NEU | The Girl Downstairs | K2 |  |
| 1076014 | Nächste »Even the Student Council Has Its Holes!«-Episode verschoben | pause | NEU | Even the Student Council Has Its Holes! | K2 |  |
| 1077696 | Termin der zweiten »Medaka Kuroiwa«-Staffel steht fest + Visual | start | NEU | Medaka Kuroiwa is Impervious to My Charms | K2 |  |
| 1078067 | Starttermin des Romance-Anime »Dengeki Daisy« + Trailer | ankuendigung | NEU | Dengeki Daisy | K2 |  |
| 1080346 | Free-TV-Termine von »Das letzte Einhorn« an Weihnachten 2026 | start | NEU | Das letzte Einhorn | K2 |  |

### Titel im Bestand, Überschrift nennt ihn nicht – 85 Fälle

| Artikel | Überschrift | Art | Titel | Vorschlagstitel | rettet | übernommen |
|---|---|---|---|---|---|---|
| 1058300 | 20 Blu-ray-Neuheiten ab sofort bei Amazon vorbestellbar | disc | im Bestand | As a Reincarnated Aristocrat; Dragon Ball Z; Dr. STONE: Science Future (+9) | K1 K2 | ja |
| 1058438 | 13 Disc-Neuheiten ab sofort im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Dragon Ball Z; Dr. STONE: Science Future; Jujutsu Kaisen: Hidden Inve… (+9) | K1 K2 | ja |
| 1058606 | Crunchyroll kündigt sechs neue Simulcast-Lizenzen für 2027 an | ankuendigung | im Bestand | Berserk of Gluttony; EAT-MAN; Everyone’s Darling Has a Secret (+3) | K1 K2 | ja |
| 1059441 | Netflix erweitert Anime-Programm mit drei neuen Serien | start | im Bestand | My Hero Academia: Vigilantes; Snowball Earth; Rooster Fighter | K2 | ja |
| 1059642 | Fünf Anime-Neuzugänge ab sofort auf Prime Video verfügbar | start | im Bestand | Demon Slayer: Entertainment District Arc; Demon Slayer: Hashira Train… (+2) | K2 | ja |
| 1059679 | Sechs weitere Anime-Neustarts ab sofort auf Crunchyroll verfügbar | start+sprachfassung | im Bestand | A Certain Dark Item; Firefly Wedding; Horror Collector (+3) | K2 |  |
| 1060002 | Disney+ nimmt zwei Anime-Neuzugänge ins Programm | start | im Bestand | Mission: Yozakura Family; Naruto Shippuden | K2 |  |
| 1060030 | TV-Guide: Anime im deutschen Fernsehen in KW 42/2026 | folgen+start | im Bestand | Hell’s Paradise; Dororo; Pokémon Horizonte: Gute Aussichten (+2) | K1 K2 | ja |
| 1060669 | Zwei Simulcast-Neustarts ab sofort bei aniverse verfügbar | start | im Bestand | Girls und Panzer: Manöver – Mehr Love-Love!; Magical Girl Raising Pro… | K1 K2 |  |
| 1060717 | Crunchyroll nimmt sechs Anime-Neuzugänge ins Programm + Synchro | start+sprachfassung | im Bestand | Ace of the Diamond act II -Second Season-; Chitose Is in the Ramune B… (+3) | K1 K2 | ja |
| 1060828 | Disney+ ergänzt einen neuen Simulcast und eine neue Synchro | start+sprachfassung | im Bestand | Dragon Ball Super: Beerus; Snowball Earth | K1 K2 | ja |
| 1060946 | Prime Video nimmt zwei weitere Neuzugänge ins Programm | start | im Bestand | Avatar: Die sieben Häfen; Yoyo & Nene – Die magischen Schwestern | K2 |  |
| 1061001 | Neun Blu-ray-Termine von AniMoon, Crunchyroll und Hardball Films verschoben | disc | im Bestand | Afro Samurai; Kaiju No. 8 – Staffel 2; Sakamoto Days – Vol. 2 (+1) | K1 K2 | ja |
| 1061657 | Vier Januar-Neuheiten 2027 bei Anime Planet vorbestellbar | disc | im Bestand | Eureka Seven; Lady Oscar; Isekai Onsen Paradise (+1) | K2 |  |
| 1062070 | TV-Guide: Anime im deutschen Fernsehen in KW 43/2026 | folgen+pause | im Bestand | Hell’s Paradise; Dororo; Pokémon Horizonte: Gute Aussichten (+2) | K1 K2 |  |
| 1062132 | Anime-Neuheiten im November 2026 auf DVD und Blu-ray | disc | im Bestand | A Silent Voice; Banana Fish; Bocchi the Rock! (+8) | K1 K2 | ja |
| 1062229 | Zwei Anime-Neuzugänge ab sofort auf Netflix verfügbar | start | im Bestand | Cyberpunk: Edgerunners II; Dragon Ball Super: Beerus | K2 |  |
| 1062255 | Fünf Disc-Neuheiten ab sofort im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Lady Oscar; Eureka Seven; Isekai Onsen Paradise (+2) | K1 K2 |  |
| 1062283 | Crunchyroll nimmt drei Anime-Neuzugänge ins Programm + Synchro | sprachfassung+start | im Bestand | As a Reincarnated Aristocrat; Your Letter | K1 K2 |  |
| 1062508 | Zwei Anime-Neuzugänge ab sofort kostenlos bei JustWatch TV verfügbar | start | im Bestand | Your Name.; Neon Genesis Evangelion | K2 |  |
| 1062641 | Netflix: Alle Anime-Neuzugänge im November 2026 | start+folgen | im Bestand | Der Held ohne Klasse: Der Aufstieg eines Talentlosen; Bass X Machina;… (+7) | K2 | ja |
| 1063615 | Zwei Synchro-Neuzugänge ab sofort auf Crunchyroll verfügbar | sprachfassung | im Bestand | A Wild Last Boss Appeared!; Die Tagebücher der Apothekerin | K1 K2 | ja |
| 1063716 | »Anime Night« auf ProSieben MAXX kehrt verkürzt zurück | folgen | im Bestand | Solo Leveling; Frieren: Nach dem Ende der Reise | K2 |  |
| 1063795 | TV-Guide: Anime im deutschen Fernsehen in KW 44/2026 | folgen+start | im Bestand | Hell’s Paradise; Dororo; Pokémon Horizonte: Gute Aussichten (+3) | K1 K2 |  |
| 1064193 | Crunchyroll ergänzt zwei weitere Anime-Neuzugänge auf Deutsch | start | im Bestand | Aoashi – Staffel 2; PSYREN | K1 K2 |  |
| 1064806 | ADN kündigt sechs Anime-Neuzugänge für November 2026 an | start+folgen | im Bestand | I Parry Everything!; Pretty Cure; Kotoura-san (+3) | K2 | ja |
| 1065067 | Disney+ nimmt zwei Anime-Neuzugänge ins Programm | folgen+start | im Bestand | Bleach: Thousand-Year Blood War; Yu-Gi-Oh! – Staffel 5 | K2 | ja |
| 1065078 | Neue Anime-Katalogtitel im November 2026 bei aniverse | start+sprachfassung | im Bestand | M.A.S.K.; The Forsaken Saintess and Her Foodie Road Trip in Another W… (+4) | K2 | ja |
| 1065119 | Zwei Anime-Neuzugänge auf Deutsch bei Crunchyroll | sprachfassung | im Bestand | Magic Knight Rayearth; The Detective Is Already Dead – Staffel 2 | K1 K2 | ja |
| 1065256 | Prime Video kündigt vier Anime-Neuzugänge an | start+abgang | im Bestand | Chaika – Die Sargprinzessin – Staffel 1; Waiting in the Summer; Chaik… (+2) | K2 | ja |
| 1065270 | 13 Disc-Neuheiten ab sofort bei Amazon vorbestellbar | disc | im Bestand | Neon Genesis Evangelion (Special Edition); Die letzte Blüte; Eureka S… (+10) | K1 K2 |  |
| 1065912 | Vier neue Blu-ray-Bundles von peppermint anime vorbestellbar | disc | im Bestand | The Promised Neverland; Saekano; Magia Record (+1) | K1 K2 |  |
| 1065927 | »Anime Night« auf ProSieben MAXX kehrt mit Film und TV-Premiere zurück | ankuendigung+start+folgen | im Bestand | Solo Leveling; Frieren: Nach dem Ende der Reise; Detektiv Conan: Das … (+2) | K2 |  |
| 1065975 | Disney+ kündigt zwei Anime-Neuzugänge für November 2026 an | start | im Bestand | Honey Lemon Soda; One Punch Man | K2 |  |
| 1066085 | Sieben Disc-Neuheiten ab sofort im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Neon Genesis Evangelion; Pokémon: Gold und Silber (Staffel 3 bis 5); … (+4) | K1 K2 |  |
| 1066100 | Drei weitere Anime-Serien ab sofort auf Deutsch bei Crunchyroll | sprachfassung | im Bestand | Firefly Wedding; The Iceblade Sorcerer Shall Rule the World – Staffel… | K1 K2 |  |
| 1066144 | Netflix nimmt zwei Anime-Neuzugänge ins Programm | start+folgen | im Bestand | Der Held ohne Klasse: Der Aufstieg eines Talentlosen; My Happy Marria… | K2 | ja |
| 1066661 | Netflix entfernt zwei Anime-Titel aus seinem Programm | abgang | im Bestand | Iron Man: Rise of Technovore; Berserk | K2 |  |
| 1066723 | TV-Guide: Anime im deutschen Fernsehen in KW 45/2026 | start+folgen | im Bestand | YAIBA: Samurai Legend; Hell’s Paradise; Dororo (+3) | K1 K2 |  |
| 1066831 | 25 Anime-Neuzugänge ab sofort auf Joyn verfügbar | start | im Bestand | Akame ga KILL!; Clannad; Clannad: Der Film (+7) | K2 | ja |
| 1067193 | Zwei Anime-Neuzugänge ab sofort auf Deutsch bei Disney+ | start | im Bestand | Honey Lemon Soda; Naruto Shippuden – Staffel 4 | K1 K2 | ja |
| 1068595 | 28 Blu-ray-Termine von Crunchyroll, AniMoon, KSM und polyband verschoben | disc | im Bestand | Kaiju No.8 – Staffel 2 (Komplettbox); Sailor Moon – Staffel 2 (Limite… (+12) | K1 K2 | ja |
| 1068887 | ProSieben MAXX startet zweiten werktäglichen Anime-Block | start | im Bestand | Dragon Ball; YAIBA: Samurai Legend; One Piece | K2 |  |
| 1068951 | Zwei Anime-Neuzugänge ab sofort auf Crunchyroll + Synchro | folgen | im Bestand | Black Clover Second Season | K1 K2 |  |
| 1069021 | Zwei weitere Anime-Neuzugänge ab sofort auf Joyn verfügbar | start+folgen | im Bestand | Akira; YAIBA: Samurai Legend | K2 | ja |
| 1069143 | TV-Guide: Anime im deutschen Fernsehen in KW 46/2026 | folgen+start | im Bestand | YAIBA: Samurai Legend; Hell’s Paradise; Dororo (+1) | K1 K2 |  |
| 1070311 | Neun Disc-Neuheiten ab sofort im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Demon Slave: The Chained Soldier; The Promised Neverland; Magia Record (+2) | K1 K2 |  |
| 1070699 | ProSiebenSat.1 schließt großen Anime-Deal mit PLAION PICTURES | start | im Bestand | Tico: Ein toller Freund; Star Blazers 2199; Hyouka (+5) | K2 |  |
| 1071396 | Prime Video ergänzt zwei Anime-Neuzugänge auf Deutsch | start | im Bestand | Anja und die vier Jahreszeiten; Code Geass: Akito the Exiled – The Wy… | K1 K2 |  |
| 1071510 | ProSieben FUN zeigt zehn Anime-Filme am Nikolaustag 2026 | start | im Bestand | Nausicaä aus dem Tal der Winde | K2 |  |
| 1071986 | Vier KSM-Neuheiten ab sofort im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Berserk – The Eclipse Edition; Angel’s Egg; Digimon Frontier (+1) | K2 |  |
| 1072200 | Vier Februar-Neuheiten 2027 bei Anime Planet vorbestellbar | disc | im Bestand | Digimon Frontier; Hell Mode; Berserk (+1) | K2 |  |
| 1072337 | 20 Blu-ray-Termine von AniMoon und polyband verschoben | disc | im Bestand | Pokémon – Staffel 14 bis 16 (Limitierte Komplettbox); Pokémon – Staff… (+10) | K1 K2 | ja |
| 1073198 | 13 Blu-ray-Neuheiten von Crunchyroll und AniMoon bei Amazon vorbestellbar | disc | im Bestand | Campfire Cooking in Another World with My Absurd Skill – Staffel 2 (K… (+10) | K1 K2 |  |
| 1073531 | Elf Disc-Neuheiten von Crunchyroll im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Campfire Cooking in Another World with My Absurd Skill; Clevatess; Dr… (+8) | K1 K2 |  |
| 1073585 | Crunchyroll kündigt zwei neue Simulcasts für Winter 2027 an | ankuendigung | im Bestand | Medaka Kuroiwa is Impervious to My Charms; Spice & Wolf: Merchant Mee… | K1 K2 |  |
| 1073600 | Netflix: Alle Anime-Neuzugänge im Dezember 2026 | folgen | im Bestand | STEEL BALL RUN: JoJo’s Bizarre Adventure; The Ramparts of Ice; Tougen… (+3) | K2 | ja |
| 1073705 | Anime-Neuheiten im Dezember 2026 auf DVD und Blu-ray | disc | im Bestand | Hallo Kurt! | K1 K2 | ja |
| 1074092 | Neue Anime-Katalogtitel im Dezember 2026 bei aniverse | start | im Bestand | Overlord: The Sacred Kingdom; Chrono Crusade; Gunslinger Girl: Il Tea… (+3) | K2 | ja |
| 1074323 | Prime Video entfernt zwei Anime-Titel aus seinem Programm | abgang | im Bestand | Eine fröhliche Familie; Karakuri Circus | K2 |  |
| 1075001 | TV-Guide: Anime im deutschen Fernsehen in KW 48/2026 | folgen+start | im Bestand | YAIBA: Samurai Legend; Akame ga KILL!; Dororo (+4) | K1 K2 |  |
| 1075866 | Disney+ nimmt zwei Anime-Neuzugänge ins Programm | start | im Bestand | One Punch Man; Naruto Shippuden | K2 |  |
| 1076080 | Oscars 2027: Sieben Anime-Filme haben Chance auf begehrten Preis | kino+start+disc | im Bestand | All You Need Is Kill; Cosmic Princess Kaguya!; Die letzte Blüte (+2) | K2 |  |
| 1076257 | Sechs Disc-Neuheiten von polyband im AKIBA PASS SHOP vorbestellbar | disc | im Bestand | Arte; Infinite Stratos – Staffel 1; Infinite Stratos – Staffel 2 (+3) | K1 K2 |  |
| 1076269 | Netflix ergänzt sein Anime-Angebot um zwei neue Serien | start | im Bestand | Call of the Night; Fool Night | K2 | ja |
| 1076668 | Vier Blu-ray-Termine von KSM Anime und AniMoon verschoben | disc | im Bestand | Bocchi the Rock! – Vol. 1 (Limited Edition mit Sammelschuber); My Lov… (+1) | K1 K2 | ja |
| 1077111 | Zwei Anime-Neuzugänge ab sofort auf Crunchyroll verfügbar | start+folgen | im Bestand | Fafner: The Beyond; Detektiv Conan | K2 |  |
| 1077218 | Neues Racing-Merchandise zu Hatsune Miku vorgestellt | disc | im Bestand | Colorful Stage! The Movie | – |  |
| 1077491 | RTL+ kündigt drei beliebte Anime-Klassiker für Dezember 2026 an | start | im Bestand | Die Biene Maja; Heidi; Wickie und die starken Männer | K2 |  |
| 1077600 | ProSieben MAXX zeigt 13 Anime-Filme zu Weihnachten 2026 | start | im Bestand | Kikis kleiner Lieferservice; Ponyo – Das große Abenteuer am Meer; Trä… (+5) | K2 |  |
| 1077624 | ADN kündigt sieben Anime-Neuzugänge für Dezember 2026 an | start | im Bestand | Rascal Does Not Dream of Bunny Girl Senpai; Angel Beats!; Eromanga Se… (+4) | K2 | ja |
| 1078075 | ProSieben MAXX kündigt sechs Anime-Filmpremieren an | start | im Bestand | Die Legende der Prinzessin Kaguya; Tränen der Erinnerung; Digimon Adv… (+3) | K2 |  |
| 1078367 | TV-Guide: Anime im deutschen Fernsehen in KW 49/2026 | folgen+start+pause | im Bestand | YAIBA: Samurai Legend; Elainas Reise; Akame ga KILL! (+6) | K1 K2 |  |
| 1078613 | Netflix kündigt vier Anime-Neuzugänge für nächsten Monat an | start | im Bestand | Evangelion: 1.11 – You Are (Not) Alone.; Evangelion: 2.22 – You Can (… (+1) | K2 |  |
| 1078657 | Prime Video entfernt sechs Anime-Serien aus seinem Programm | abgang | im Bestand | Kanon; Oshi no Ko; Suicide Squad ISEKAI (+3) | K2 |  |
| 1078716 | RTL+ entfernt drei Anime-Serien aus seinem Programm | abgang | im Bestand | Boruto: Naruto Next Generations; Naruto; Naruto Shippuden | K2 |  |
| 1079509 | Zwei Anime-Neuzugänge ab sofort auf Disney+ verfügbar | start | im Bestand | Suzume; One Punch Man | K2 |  |
| 1079536 | ProSieben MAXX zeigt sieben Anime-Filme an Silvester 2026 | start | im Bestand | Kikis kleiner Lieferservice; Ponyo – Das große Abenteuer am Meer; Trä… (+4) | K2 |  |
| 1079563 | Alle Anime-Filme im Dezember 2026 auf ProSieben MAXX | start | im Bestand | Detektiv Conan Film 27: Das 1-Million-Dollar-Pentagram; My Hero Acade… (+3) | K2 |  |
| 1079883 | Crunchyroll stellt Blu-ray-Releaseplan bis Januar 2027 vor | disc | im Bestand | A Gatherer's Adventure in Isekai; Black Butler: Emerald Witch Arc; Di… (+10) | K1 K2 |  |
| 1079929 | Netflix entfernt zwei Anime-Serien aus seinem Katalog | abgang | im Bestand | Reincarnated as a Sword; Naruto Shippuden | K2 |  |
| 1079954 | ZDFneo und ONE werden bald ein gemeinsamer Free-TV-Sender | start | im Bestand | Tokyo Godfathers | K2 |  |
| 1080180 | Drei Anime-Neuzugänge ab sofort bei aniverse verfügbar | sprachfassung+start | im Bestand | Call of the Night; Overlord: The Sacred Kingdom; Wolf Girl and Black … | K2 |  |
| 1080480 | ProSieben MAXX beendet wochenlange Pause der »Anime Night« mit TV-Premiere | start+folgen | im Bestand | Detektiv Conan: Das 1-Million-Dollar-Pentagram; Elainas Reise: The Wa… (+1) | K2 |  |
| 1080740 | Acht limitierte Blu-ray-Steelbooks von Crunchyroll ab sofort erhältlich | disc | im Bestand | A Silent Voice; Jujutsu Kaisen – Staffel 1; Kaiju No. 8 – Staffel 1 (+5) | K1 K2 | ja |

### Vorschläge nicht mehr im Bestand gespeichert – 7 Fälle

| Artikel | Überschrift | Art | Titel | Vorschlagstitel | rettet | übernommen |
|---|---|---|---|---|---|---|
| 1060648 | Termin des zweiten Blu-ray-Volumes der vierten »Shield Hero«-Staffel + Design | – | n/a | – | K1 K2 |  |
| 1064211 | »Rascal Does Not Dream«-Finalfilm startet heute im Kino | – | n/a | – | K1 K2 |  |
| 1064556 | »Umamusume: Pretty Derby – Beginning of a New Era« kommt ins Kino | – | n/a | – | K1 K2 |  |
| 1065213 | crunchyroll blu ray releaseplan bis dezember 2026 | – | n/a | – | K2 | ja |
| 1066653 | Prime Video ergänzt Neuzugang und verlängert Serienlizenz | – | n/a | – | K2 | ja |
| 1072136 | TV-Guide: Anime im deutschen Fernsehen in KW 47/2026 | – | n/a | – | K1 K2 |  |
| 1073218 | Zweite »Campfire Cooking«-Staffel erscheint als Blu-ray-Komplettbox + Design | – | n/a | – | K1 K2 | ja |

### Was auch „T+ oder K2“ noch verliert (5)

- 1059180 „»Bunny Girl Senpai«-Figur von Mai Sakurajima erhält Neuauflage“ (kino; NEU; Vorschlagstitel: Rascal Does Not Dream of a Dear Friend)
- 1065659 „HBO Max nimmt Original-Serie »Lazarus« ins Programm“ (start; NEU; Vorschlagstitel: Lazarus)
- 1065761 „Neue Figur von Empee aus »Magic Repo Man« vorgestellt“ (start; NEU; Vorschlagstitel: Magic Repo Man: Dumped by My Party, I’ll Cash In With a Cute Support Fairy to Become the Strongest!)
- 1068262 „Neue »Young Ladies Don’t Play Fighting Games«-Figur von Mio Yorue enthüllt“ (start; NEU; Vorschlagstitel: Young Ladies Don’t Play Fighting Games)
- 1077218 „Neues Racing-Merchandise zu Hatsune Miku vorgestellt“ (disc; im Bestand; Vorschlagstitel: Colorful Stage! The Movie)

### Wirksame Artikel ohne erhaltene Überschrift (nicht messbar, 7)

1050083, 1056555, 1058515, 1059049, 1065500, 1065614, 1071384

## Empfehlung

1. **Keinen Titel-/Schlüsselwort-Vorfilter einführen.** Er verwirft entweder viele wirksame Artikel (T: 49,6 %, T+ oder K1: 27,5 %) – darunter 52 Fälle mit Titel außerhalb des Bestands (neu angekündigte Synchro-Kandidaten, das Projektziel) – oder spart praktisch nichts (T+ oder K2). Das Kriterium „etwas bewirken können“ ist an der Überschrift nicht ablesbar.
2. **Optional und billig: eine Negativliste für reine Handels-Aktionen** (H2). Gemessen 27 leere gespart, 1 wirksame verloren (Madoka-Komplettbox „zum Sonderpreis“, Art kino+sprachfassung; sie wäre zu retten, indem H2 bei „Komplettbox“/„Blu-ray“ nicht greift). Erwartete Ersparnis im Dauerbetrieb (Schätzung, nicht saisonbereinigt messbar) **etwa 3–5 % der Lesungen (≈ 2–4 je Woche)**; die gemessenen 6,5 % sind durch Black Friday überhöht. Risiko: ein Artikel mit Disc-/Synchro-Terminen im Rabatt-Gewand fällt weg; der Filter müsste „verschiebt, löscht nicht“ folgen (Grundsatz in `.claude/baum/daten/grundsaetze.md`): ausgelassene Artikel mit Zähler und Stichprobe protokollieren, nicht stumm.
3. **Das Ziel „Claude liest kaum noch Anime2You“ ist mit Vorfiltern nicht erreichbar:** 59,8 % der Lesungen sind wirksam. Hebel liegt woanders: (a) 82,0 % der Lesungen hinterlassen (bisher) keine Spur im Datensatz (nur 18,0 % der Artikel sind irgendwo zitiert); ein Teil ist noch nicht abgearbeitet. Die Weiterverarbeitung der Vorschläge zu Handeinträgen ist vermutlich der Engpass der Autonomie, nicht das Lesen (nicht gemessen, wie viele Vorschläge unerledigt liegen); (b) Figuren-/Merch-Artikel (44 gemessen, 43 wirksam) liefern Vorschläge fast nur aus Boilerplate-Sätzen („ist hierzulande mit deutscher Sprachfassung bei X verfügbar“), ein gezielter Auftrag an Claude für diese Klasse oder ein Regelleser für genau diesen Satz wäre ein eigener, messbarer Versuch (Regelleser-Messung: `pipeline/anime2you-router.ts` erspart bisher 0).
4. Die belastbare Messung eines Textfilters (Treffer im Artikeltext, nicht in der Überschrift) braucht gespeicherte Artikeltexte; `gelesen` hält sie nicht. Vorschlag, falls gewünscht: einen Lauf lang `Überschrift + Treffer-Flags` je Artikel in `anime2you-schatten.json` mitschreiben (kein Eingriff in die Auswahl), dann die Messung auf voller Basis wiederholen.

## Grenzen

- **Überschriften fehlen für 181 von 595 Artikeln** (30,4 %), am stärksten bei leeren (174 von 239 ohne Überschrift). Die gemessenen leeren stammen aus dem Feed-Scrape (jüngste ~45 Tage); ältere leere Artikel sind unterrepräsentiert.
- Der Bestand ist der von heute, nicht der beim Lesen: Titel, die erst durch die Vorschläge in den Bestand kamen, zählen als Treffer. Das begünstigt den Filter, die Falsch-Negativ-Zahlen sind also eher zu niedrig.
- „Wirksam“ ist eine Obergrenze (Vorschlag ≠ Termin); „übernommen“ eine unscharfe Untergrenze (Zitat irgendwo im Repo, auch durch andere Wege, und Handeinträge der letzten Tage sind noch nicht erfolgt). Zwischen 18,0 % und 59,8 % liegt die wahre Wirksamkeit.
- 17 wirksame Artikel haben keine gespeicherten Vorschläge mehr (Bestand wird bereinigt); ihre Art ist „–“.
- Wortlisten (K1, K2, H2) sind meine Setzung, nicht optimiert; Mindestlänge 5 Zeichen für Namen (Gegenprobe mit 8 Zeichen, T strikt: 213 statt 173 wirksame verloren). Generische Namen („Another“, „Dragon“) erzeugen einzelne Fehltreffer, die nur die Ersparnis mindern.
- Zeitfenster: 2026-10-11–2026-12-05, nur Wochen mit Lesungen.

## Methode

Skripte im Scratchpad (nicht eingecheckt): Titelzuordnung je `gelesen`-ID aus `vorschlaege[].artikel`, dann `anime2you.json` (`articleTitle` über die ID in der Adresse), dann Adress-Slug aus allen Datendateien; Namensabgleich über Token-Folgen; `übernommen` über `grep` nach `anime2you.de/news/<id>` außerhalb `data/proposals/`. Alle Zahlen aus diesen Läufen am 05.12.2026.

Verbrauch: 0 GitHub-REST-Abrufe für die Messung (Repo-Dateien); Einreichen siehe PR.
