# TOGGO-Links: Inventur 24.11.2026

Quelle der Serienseiten: Katalog der TOGGO-Schnittstelle (`production-n.toggo.de/api/assetstore/vod/asset?filter=type[series]`, 253 Serien, abgerufen 24.11.2026) gegen `public/data/titles.json` (2929 Titel) und `public/data/cartoons.json` (922 Cartoons) von main. Adressen kürzen `…` zu `…`.

**Stand 11.12.2026 (Abgleich mit `origin/zug`):** Die Tabellen unten sind die Inventur vom 24.11.2026 und bleiben als Geschichte stehen; `public/data/titles.json` hat inzwischen 2930 Titel, `cartoons.json` 925 (Messung: `node -e` über `.length`), `data/toggo.json` trägt `katalog` mit 252 Serien (`geholtAm` 10.12.2026). Gebaut ist die Zuordnung in `pipeline/lib/toggo-seiten.ts` (Rechnung) und `pipeline/bau/13-1-toggo-seiten.ts` (Bau, Handliste `data/curated/toggo-seiten.yaml` mit den Schlüsseln `pokemon`, `titel`, `falsch`); der Wächter heißt `pipeline/check-toggo-seiten-bestand.ts` (Bestandsliste `tools/check-bestand-liste.txt`) und führt `OHNE_SERIE` mit genau den vier Ausnahmen aus dem Abschnitt „Unverändert und offen“. Stichprobe gegen `public/data/titles.json`: die Links der Kennungen 481, 482, 527, 1564, 20992, 177166 stehen wie in der Tabelle, 2547, 2225 und 2836 tragen keinen TOGGO-Link, Dragon Ball Daima (170083) hat weiter zwei Serienlinks.

## Anime-Titel (`titles.json`): 12 Titel geändert oder ergänzt

| Kennung | Titel | bisheriger Link | richtiger Link | Beleg |
|---|---|---|---|---|
| 481 | Yu-Gi-Oh! | …/yu-gi-oh-pty647 | …/yu-gi-oh-pty647/serien/yu-gi-oh-vse428 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| 482 | Yu-Gi-Oh! GX | …/yu-gi-oh-pty647 | …/yu-gi-oh-pty647/serien/yu-gi-oh-gx-vse430 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| 527 | Pokémon | …/pokemon | …/pokemon/serien/pokemon-indigo-liga | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 1564 | Pokémon Advanced Generation | (kein Link) | …/pokemon/serien/pokemon-advanced | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 1565 | Pokémon: Diamant & Perl | (kein Link) | …/pokemon/serien/pokemon-diamond-and-pearl | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 2547 | Die kleine Prinzessin Sara | …/die-kleine-prinzessin-pty588 | (entfernt) | Link entfernt: Die Figur gehört zur britischen „Little Princess“ (VSE341, Teddy Gisbert), nicht zur Anime-Serie „Die kleine Prinzessin Sara“ (1985); JustWatch hat beide verwechselt |
| 14093 | Pokémon: Schwarz & Weiß Staffel 2 | (kein Link) | …/pokemon/serien/pokemon-schwarz--weis-rivalen-des-schicksals | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 17115 | Pokémon: Schwarz & Weiß Staffel 2 - Epis | (kein Link) | …/pokemon/serien/pokemon-schwarz--weis-abenteuer-in-einal | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 19291 | Pokémon: Die TV-Serie - XY | (kein Link) | …/pokemon/serien/pokemon--die-tv-serie-xy | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 20992 | Haikyu!! Zweite Staffel | …/haikyu-pty652 | …/haikyu-pty652/serien/haikyu-vse433 | TOGGO führt alle vier Staffeln unter einer Serie (season_no 1–4); Titel „Haikyu!! Zweite Staffel“ = Staffel 2, die Figurenseite haikyu-pty652 hat nur diese Serie |
| 112153 | Pokémon Reisen: Die Serie | …/pokemon/serien/pokemon-meister-reisen-die-serie | …/pokemon/serien/pokemon-reisen-die-serie | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |
| 158870 | Pokémon: Abenteuer eines Pokémon-Meister | (kein Link) | …/pokemon/serien/pokemon-ultimative-reisen-die-serie-vse224 | deutsche Staffel = season_no der TOGGO-Folgen (`data/curated/toggo-seiten.yaml`) |

## Cartoons (`cartoons.json`): 62 Titel geändert oder ergänzt

| Kennung | Titel | bisheriger Link | richtiger Link | Beleg |
|---|---|---|---|---|
| -236364 | Lana Longbeard | …/lana-longbeard-pty616 | …/lana-longbeard-pty616/serien/lana-longbeard-vse390 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -236234 | DORA | …/dora-pty609 | …/dora-pty609/serien/dora-vse371 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -231394 | Die Abenteuer der Teenage Mutant Ninja T | …/teenage-mutant-ninja-turtles-pty612 | …/teenage-mutant-ninja-turtles-pty612/serien/die-abenteuer-der-teenage-mutant-ninja-turtles-vse378 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -233064 | Barbie - Ein verborgener Zauber | …/barbie | …/barbie/serien/barbie--ein-verborgener-zauber-vse262 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -225320 | LEGO DreamZzz | …/dreamzzz-pty529 | …/dreamzzz-pty529/serien/dreamzzz--abenteuer-der-traumwelten-vse255 | Name „LEGO DreamZzz“ = „DreamZzz“ bei TOGGO; die Figur dreamzzz-pty529 hat nur diese Serie |
| -221504 | Unicorn Academy | …/unicorn-academy-pty562 | …/unicorn-academy-pty562/serien/unicorn-academy-vse376 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -218695 | LEGO Friends: Das nächste Kapitel | …/friends | …/friends/serien/friends-das-naechste-kapitel-vse360 | Name gleich bis auf „LEGO“; die Figur friends hat nur diese Serie |
| -214875 | Rubble & Crew | …/rubble--crew-pty561 | …/rubble--crew-pty561/serien/rubble--crew-vse294 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -212989 | LEGO Ninjago: Aufstieg der Drachen | …/ninjago | …/ninjago/serien/ninjago--aufstieg-der-drachen-vse256 | Name „LEGO Ninjago: Aufstieg der Drachen“ = „Ninjago - Aufstieg der Drachen“ |
| -220687 | Monster Loving Maniacs | …/monster-loving-maniacs-pty538 | …/monster-loving-maniacs-pty538/serien/monster-loving-maniacs-vse271 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -215806 | Hello Kitty: Super Style! | …/hello-kitty-pty531 | …/hello-kitty-pty531/serien/hello-kitty-super-style-vse260 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -209549 | Floyd Fliege | (kein Link) | …/floyd-fliege-pty668/serien/floyd-fliege-vse445 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -208759 | S.M.A.S.H.! | (kein Link) | …/smash-pty523/serien/smash-vse243 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -199175 | Barbie im Doppelpack | …/barbie | …/barbie/serien/barbie-im-doppelpack | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -194703 | Sesame Street’s Mecha Builders | (kein Link) | …/sesame-streets-mecha-builders-pty522/serien/sesame-streets-mecha-builders-vse242 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -155780 | Hier kommen die Batwheels | …/batwheels-pty539 | …/batwheels-pty539/serien/batwheels-vse272 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -131532 | Monster High | …/monster-high-pty536 | …/monster-high-pty536/serien/monster-high-vse275 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -226566 | Milo | (kein Link) | …/milo-pty567/serien/milo-vse318 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -200751 | Brave Bunnies | …/brave-bunnies | …/brave-bunnies/serien/brave-bunnies--hasenbande-unterwegs | deutscher Name „Brave Bunnies - Hasenbande unterwegs“, die Figur brave-bunnies hat nur diese Serie |
| -138519 | Nova One - Mission Sonnenstaub | …/nova-one | …/nova-one/serien/nova-one--mission-sonnenstaub | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -136322 | Dragons - Die 9 Welten | …/dragons | …/dragons/serien/dragons--die-9-welten-vse236 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -132983 | Die Oktonauten auf dem Festland | …/die-oktonauten | …/die-oktonauten/serien/die-oktonauten-auf-dem-festland-vse263 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -131721 | Oggy Oggy | …/oggy-pty519 | …/oggy-pty519/serien/oggy-oggy-vse233 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -126824 | Die Patrick Star Show | …/spongebob-schwammkopf | …/spongebob-schwammkopf/serien/die-patrick-star-show-vse362 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -115895 | Dino Ranch | …/dino-ranch | …/dino-ranch/serien/dino-ranch-vse197 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -111474 | Gabby's Dollhouse | …/gabbys-dollhouse-pty634 | …/gabbys-dollhouse-pty634/serien/gabbys-dollhouse-vse403 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -96659 | He-Man and the Masters of the Universe | (kein Link) | …/he-man-pty535/serien/he-man-and-the-masters-of-the-universe-vse265 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -128072 | Pikwik Pack | …/pikwik-pack | …/pikwik-pack/serien/pikwik-pack-vse28 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -120161 | 100 Prozent Wolf - Die Legende des Monds | …/100-wolf | …/100-wolf/serien/100-wolf--die-legende-des-mondsteins | Name „100 Prozent Wolf“ = „100% Wolf“; die Figur 100-wolf hat nur diese Serie |
| -114718 | Cocomelon | …/cocomelon | …/cocomelon/serien/cocomelon-vse54 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -114771 | Kingdom Force | …/kingdom-force | …/kingdom-force/serien/kingdom-force-vse42 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -101313 | Bo, Flo & Co. - Familie und so | …/bo-flo--co | …/bo-flo--co/serien/bo-flo--co--familie-und-so | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -97959 | Care Bears: Unlock the Magic | …/gluecksbaerchis--entdecke-die-magie-pty662 | …/gluecksbaerchis--entdecke-die-magie-pty662/serien/gluecksbaerchis--entdecke-die-magie-vse441 | deutscher Name „Glücksbärchis - Entdecke die Magie“ = Care Bears: Unlock the Magic; die Figur hat nur diese Serie |
| -94107 | LEGO City Abenteuer | …/city--abenteuer | …/city--abenteuer/serien/city--abenteuer-vse107 | Name „LEGO City Abenteuer“ = „City - Abenteuer“; die Figur city--abenteuer führt nur sie und „City: Keine Limits“ (Shorts) |
| -94045 | Dragons - Die jungen Drachenretter | …/dragons--die-jungen-drachenretter-helden-der-luefte-pty623 | …/dragons--die-jungen-drachenretter-helden-der-luefte-pty623/serien/dragons--die-jungen-drachenretter-vse394 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -93260 | Die Casagrandes | …/willkommen-bei-den-louds | …/willkommen-bei-den-louds/serien/die-casagrandes-vse358 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -88910 | Gigantosaurus | …/gigantosaurus | …/gigantosaurus/serien/gigantosaurus-vse99 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -88367 | Scooby Doo und wer bist Du | (kein Link) | …/scooby-doo-pty178/serien/scooby-doo-und-wer-bist-du-vse49 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -95775 | Voll zu spät! | …/voll-zu-spaet | …/voll-zu-spaet/serien/voll-zu-spaet-vse303 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -13247 | Sylvanian Families | …/sylvanian-families-pty613 | …/sylvanian-families-pty613/serien/sylvanian-families-vse385 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -78839 | Barbie: Dreamtopia | …/barbie--dreamtopia-pty622 | …/barbie--dreamtopia-pty622/serien/barbie--dreamtopia | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -74495 | Die Supermonster | …/die-supermonster | …/die-supermonster/serien/die-supermonster-vse67 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -72442 | Hotel Transsilvanien: Die Serie | …/hotel-transsilvanien | …/hotel-transsilvanien/serien/hotel-transsilvanien--die-serie | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -80026 | Ranger Rob | …/ranger-rob | …/ranger-rob/serien/ranger-rob-vse307 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -68073 | Willkommen bei den Louds | …/willkommen-bei-den-louds | …/willkommen-bei-den-louds/serien/willkommen-bei-den-louds-vse304 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -73574 | Go Jetters | …/go-jetters | …/go-jetters/serien/go-jetters-vse83 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -67106 | Die Nektons - Abenteurer der Tiefe | …/die-nektons | …/die-nektons/serien/die-nektons--abenteurer-der-tiefe | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -65858 | LEGO Nexo Knights | …/nexo-knights | …/nexo-knights/serien/nexo-knights--die-ritter-der-zukunft | Name gleich bis auf „LEGO“ und „Die Ritter der Zukunft“; die Figur nexo-knights hat nur diese Serie |
| -64572 | Alvinnn!!! und die Chipmunks | …/alvinnn-und-die-chipmunks | …/alvinnn-und-die-chipmunks/serien/alvinnn-und-die-chipmunks-vse315 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -62475 | Heidi | …/heidi-pty555 | …/heidi-pty555/serien/heidi-vse290 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -76021 | Familie Fox – Die Geheimnishüter | …/familie-fox | …/familie-fox/serien/familie-fox--die-geheimnishueter | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -64586 | Lassie | (kein Link) | …/lassie-pty580/serien/lassie-vse334 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -57532 | Paw Patrol: Helfer auf vier Pfoten | …/paw-patrol | …/paw-patrol/serien/paw-patrol--helfer-auf-vier-pfoten-vse302 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -55924 | Camp Lakebottom | …/camp-sumpfgrund-pty50 | …/camp-sumpfgrund-pty50/serien/camp-sumpfgrund-vse110 | Camp Lakebottom heißt auf Deutsch „Camp Sumpfgrund“; die Figur camp-sumpfgrund-pty50 hat nur diese Serie |
| -40050 | Der kleine Tiger Daniel | …/der-kleine-tiger-daniel-pty118 | …/der-kleine-tiger-daniel-pty118/serien/der-kleine-tiger-daniel-vse9 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -35094 | Go Wild! - Mission Wildnis | …/go-wild | …/go-wild/serien/go-wild--mission-wildnis | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -37472 | Die Oktonauten | …/die-oktonauten | …/die-oktonauten/serien/die-oktonauten-vse18 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -20407 | Chuggington - Die Loks sind los! | …/chuggington | …/chuggington/serien/chuggington--die-loks-sind-los | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -16673 | Kleine Prinzessin | (kein Link) | …/die-kleine-prinzessin-pty588/serien/die-kleine-prinzessin-vse341 | TOGGOs „Die Kleine Prinzessin“ ist die britische „Little Princess“ (Teddy Gisbert, 4 Staffeln; Quelle fernsehserien.de/kleine-prinzessin), also dieser Cartoon, nicht die Anime-Serie „Prinzessin Sara“ (2547) |
| -2437 | Pocoyo | (kein Link) | …/pocoyo-pty636/serien/pocoyo-vse415 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -246 | Avatar - Der Herr der Elemente | …/avatar--der-herr-der-elemente-pty658 | …/avatar--der-herr-der-elemente-pty658/serien/avatar--der-herr-der-elemente-vse437 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |
| -12225 | Peppa Wutz | …/peppa-pig | …/peppa-pig/serien/peppa-pig-vse22 | Name der Serie = Name des Titels, die Figur führt die Serie (Katalog `data/toggo.json`) |

## Pokémon-Hauptserie: Serienseite je deutsche Staffel (`tg` in `public/data/folgen/<Kennung>.json`)

Hauptlink eines Titels = erste Zeile seiner Staffeln.

| Kennung | Titel | Staffel | TOGGO-Serienseite |
|---|---|---|---|
| 527 | Pokémon | 1 | …/pokemon/serien/pokemon-indigo-liga |
| 527 | Pokémon | 2 | …/pokemon/serien/pokemon-orange-liga |
| 527 | Pokémon | 3 | …/pokemon/serien/pokemon-die-johto-reisen |
| 527 | Pokémon | 4 | …/pokemon/serien/pokemon-die-johto-liga-champions |
| 527 | Pokémon | 5 | …/pokemon/serien/pokemon-master-quest |
| 1564 | Pokémon Advanced Generation | 6 | …/pokemon/serien/pokemon-advanced |
| 1564 | Pokémon Advanced Generation | 7 | …/pokemon/serien/pokemon-advanced-challenge |
| 1564 | Pokémon Advanced Generation | 8 | …/pokemon/serien/pokemon-advanced-battle |
| 1564 | Pokémon Advanced Generation | 9 | …/pokemon/serien/pokemon-battle-frontier |
| 1565 | Pokémon: Diamant & Perl | 10 | …/pokemon/serien/pokemon-diamond-and-pearl |
| 1565 | Pokémon: Diamant & Perl | 11 | …/pokemon/serien/pokemon-dp-battle-dimension |
| 1565 | Pokémon: Diamant & Perl | 12 | …/pokemon/serien/pokemon-dp-galactic-battles |
| 1565 | Pokémon: Diamant & Perl | 13 | …/pokemon/serien/pokemon-dp-sieger-der-sinnoh-liga |
| 9107 | Pokémon: Schwarz & Weiß | 14 | …/pokemon/serien/pokemon-schwarz--weis |
| 9107 | Pokémon: Schwarz & Weiß | 15 | …/pokemon/serien/pokemon-schwarz--weis-rivalen-des-schicksals |
| 14093 | Pokémon: Schwarz & Weiß Staffel 2 | 15 | …/pokemon/serien/pokemon-schwarz--weis-rivalen-des-schicksals |
| 14093 | Pokémon: Schwarz & Weiß Staffel 2 | 16 | …/pokemon/serien/pokemon-schwarz--weis-abenteuer-in-einal |
| 17115 | Pokémon: Schwarz & Weiß Staffel 2 - Episode N | 16 | …/pokemon/serien/pokemon-schwarz--weis-abenteuer-in-einal |
| 17873 | Pokémon: Schwarz & Weiß - Abenteuer in Einall und darüber hinaus | 16 | …/pokemon/serien/pokemon-schwarz--weis-abenteuer-in-einall-und-darueber-hinaus |
| 19291 | Pokémon: Die TV-Serie - XY | 17 | …/pokemon/serien/pokemon--die-tv-serie-xy |
| 19291 | Pokémon: Die TV-Serie - XY | 18 | …/pokemon/serien/pokemon--die-tv-serie-xy--erkundungen-in-kalos |
| 21356 | Pokémon: Die TV-Serie - XYZ | 19 | …/pokemon/serien/pokemon--die-tv-serie-xyz |
| 97634 | Pokémon: Die TV-Serie - Sonne & Mond | 20 | …/pokemon/serien/pokemon--die-tv-serie-sonne--mond |
| 97634 | Pokémon: Die TV-Serie - Sonne & Mond | 21 | …/pokemon/serien/pokemon-sonne--mond--ultra-abenteuer-vse276 |
| 97634 | Pokémon: Die TV-Serie - Sonne & Mond | 22 | …/pokemon/serien/pokemon--die-tv-serie-sonne--mond--ultra-legenden |
| 112153 | Pokémon Reisen: Die Serie | 23 | …/pokemon/serien/pokemon-reisen-die-serie |
| 112153 | Pokémon Reisen: Die Serie | 24 | …/pokemon/serien/pokemon-meister-reisen-die-serie |
| 112153 | Pokémon Reisen: Die Serie | 25 | …/pokemon/serien/pokemon-ultimative-reisen-die-serie-vse224 |
| 158870 | Pokémon: Abenteuer eines Pokémon-Meisters | 25 | …/pokemon/serien/pokemon-ultimative-reisen-die-serie-vse224 |

## Unverändert und offen

- Serienseiten (22 Titel, z. B. Naruto, Beyblade X, Boruto, Pokémon Horizonte) und Filme (22 Pokémon-Filme, alle im Filmkatalog der Schnittstelle) zeigten schon auf die richtige Seite und bleiben.
- Vier Figurenseiten ohne Serie im Katalog bleiben (benannte Ausnahmen `OHNE_SERIE` im Wächter): Trolls - Die Party geht weiter! (-76205), Disney Junior Music Nursery Rhymes (-84387), Die Tom und Jerry Show (-47480), LEGO Ninjago: Meister des Spinjitzu (-38693; 15 Ninjago-Serien, keine trägt den Namen).
- Heidi (Anime 2225): TOGGOs „Heidi“ hat 65 Folgen in 2 Staffeln, der Anime 52; der Link steht beim Cartoon „Heidi“ (-62475, in der Liste oben).
- Wickie und die starken Männer (Anime 2836, 1974, 25 min, 3 Staffeln): TOGGOs Wickie (VSE287) ist die CGI-Serie von 2014 (12 min, 1 Staffel, ebenfalls 78 Folgen); kein Link, Adresse unter `falsch`.
- Zugang: umgeschriebene und schon aufgelöste TOGGO-Links tragen den Zugang der Serie (frei = kostenloses Fenster, das nicht abgelaufen ist, sonst Abo): Anime 481, 482, 2116, 3972, 20464, 20992 von „kostenlos“ auf „abo“, Pokémon 527 von „kauf“ auf „kostenlos“; bei Cartoons 2 von „kostenlos“ auf „abo“.
- Dragon Ball Daima (170083) trägt zwei Serienlinks (`…/sammlung/alle-formate/serien/…` aus `data/watch-links.yaml`, `…/serien/…-vse446/` vom Sammler); beide sind Serienseiten, die Doppelung bleibt.
- Bakugan (177166): `VSE273` fehlt in der Serienliste (Folgenabruf 202 ohne Inhalt) — Link bleibt, siehe `docs/wissen/quellen.md`.
