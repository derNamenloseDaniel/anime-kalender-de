# Claude-Lesungen: Zuordnung, Messung und Bau (F173, Scheibe 4)

Stand 05.12.2026, Basis `origin/zug` (fb952faa). Auftrag: Lesungen, die der Bau keinem Titel zuordnet (`data/proposals/nicht-zugeordnet.json`, Quelle „Claude-Lesung“).

## Messweg

Die Datei `data/proposals/nicht-zugeordnet.json` im Repo hält nur die 3 Handeinträge der letzten Sammelartikel-Läufe; die 102 Einträge des Baus entstehen erst im Lauf. Darum nachgerechnet: `uebernahmeAus` (`pipeline/lib/anime2you-uebernahme.ts`) mit denselben Eingaben wie `termineAusClaude` auf dem Stand von `origin/zug`:

- Lesungen: `data/proposals/anime2you-extraktion.json` (869 Vorschläge).
- Titel: `public/data/titles-core.json` und `public/data/ohne-synchro.json` (`data/titles.json` gibt es nicht), dazu `data/cartoons.json` und die aniSearch-Synonyme.
- Vorhandene Termine: `public/data/releases.json` ohne die Termine `auto-a2y-*` (sie entstehen im selben Lauf), Disc-Index `data/disc-ausgaben.json`.
- Skript (Scratchpad, nicht im Repo): Aufruf der Funktion, Ausgabe der Verluste; Zahlen vorher mit dem Code von `origin/zug`, nachher mit dem Bau dieses Zweigs.

**Abweichung zur Meldung:** gemessen werden 113 Verluste aus Claude-Lesungen (Meldung: 99 von 102). Die Ursache der Differenz ist nicht geklärt (der echte Bau lief mit anderem Titel- und Terminbestand als die Nachrechnung; vermutlich nicht belegt). Die Zahlen unten gelten für die Nachrechnung auf dem Zugstand, nicht für den Lauf von 19:59Z; die Verlustart-Verteilung (ohneTitel 85) ist der Teil, den der Bau ändert.

## Klassen

- **a** Das Werk steht im Bestand, der Abgleich scheitert am Namen (Zusatz, Kurzname, Schreibweise).
- **b** Der Titel fehlt im Bestand.
- **c** Anderer Grund: Staffel oder Teil fehlt im Titel (`ohneTeil`), Name passt zu mehreren Titeln (`mehrdeutig`), Fernsehserie (`tvSerie`), Handeintrag mit anderem Tag (`handGewinnt`). Datum, Plattform und Ton schließen schon vor der Zuordnung aus (`unbelastbar`, nicht in der Liste).

| Klasse | Einträge | davon |
|---|---|---|
| a | 56 | 30 durch den Bau gelöst (Nachrechnung: 2 neue Termine, 28 schon belegt; echter Bau laut Datenbilanz: 5 neue Termine, 25 schon belegt), 26 offen |
| b | 29 | nicht gebaut (Titel fehlt) |
| c | 28 | ohneTeil 20, mehrdeutig 5, tvSerie 2, handGewinnt 1; nicht gebaut |
| gesamt | 113 | nachher 83 Verluste |

Verlustarten vorher (Spalte „Verlustart“): ohneTitel 85, ohneTeil 20, mehrdeutig 5, tvSerie 2, handGewinnt 1.

Die Vermutung des Auftrags stimmt für 30 Einträge (Produktzusätze). Nicht stimmt: „Pokémon: XY (Staffel 17 bis 19)“ ist Klasse b, im Bestand gibt es keinen Titel „Pokémon XY“ (141855 „X&Y“ ist ein anderes Werk, 527 der Sammeltitel).

**Korrektur nach dem echten Bau (Datenbilanz-Kommentar auf PR 6069, Bot `pr-datenbilanz`, Kommentar 7444958250):** Der frische Bau der Basis zeigt 5 Titel mit neuem Disc-Termin: Die Königin der tausend Jahre (1548), Infinite Stratos (9041), Infinite Dendrogram (107420), Bocchi the Rock! (130003), Sakamoto Days (177709). Die Nachrechnung fand nur die ersten zwei; bei den anderen drei kannte mein Nachbau Bestand oder Disc-Index mit einem Tag, den der echte Bau nicht hat. In der Tabelle steht deshalb bei diesen drei „Termin schon belegt“ (Nachrechnung); maßgeblich ist der echte Bau.

## Alle Einträge

| Nr | Tag | Plattform | Lesung | Verlustart | Klasse | Bestand / Grund | Ergebnis nach dem Bau |
|---|---|---|---|---|---|---|---|
| 1 | 2026-12-04 | tv | Detektiv Conan Film 27: Das 1-Million-Dollar-Pentagram | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 2 | 2026-12-11 | tv | My Hero Academia: Two Heroes | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 3 | 2026-12-18 | tv | My Hero Academia: Heroes Rising | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 4 | 2026-12-04 | disc | Die Tagebücher der Apothekerin | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 5 | 2026-12-04 | disc | Jujutsu Kaisen | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 6 | 2026-12-04 | disc | Kaiju No. 8 | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 7 | 2026-12-04 | disc | Miss Kobayashi's Dragon Maid | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 8 | 2026-12-04 | disc | Miss Kobayashi's Dragon Maid | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 9 | 2027-01-15 | disc | As a Reincarnated Aristocrat | mehrdeutig | c | Name passt zu mehreren Titeln | unverändert (mehrdeutig) |
| 10 | 2027-01-15 | disc | Die Tagebücher der Apothekerin | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 11 | 2026-12-13 | tv | Tokyo Godfathers | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 12 | 2026-12-25 | tv | Digimon Adventure tri. Chapter 4 – Lost | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 13 | 2026-12-25 | tv | Digimon Adventure tri. Chapter 5 – Coexistence | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 14 | 2026-12-25 | tv | Digimon Adventure tri. Chapter 6 – Our Future | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 15 | 2026-12-25 | tv | Beauty Water | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 16 | 2026-12-11 | disc | Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 17 | 2026-12-18 | disc | Bocchi the Rock! – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 18 | 2027-01-28 | disc | Die Königin der 1000 Jahre (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | Termin neu (auto-a2y-1548-disc-2027-01-28) |
| 19 | 2027-02-05 | disc | My Love Story with Yamada-kun at Lv999 – Vol. 2 (Limited Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 20 | 2026-12-15 | rtlplus | Die Biene Maja | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 21 | 2026-12-15 | primevideo | Die Biene Maja | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 22 | 2026-12-15 | rtlplus | Heidi | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 23 | 2026-12-15 | primevideo | Heidi | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 24 | 2026-12-15 | rtlplus | Wickie und die starken Männer | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 25 | 2026-12-15 | primevideo | Wickie und die starken Männer | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 26 | 2026-12-25 | tv | Digimon Adventure tri. Chapter 1 – Reunion | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 27 | 2026-12-25 | tv | Digimon Adventure tri. Chapter 2 – Determination | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 28 | 2027-01-29 | disc | Infinite Stratos – Staffel 1 | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | Termin neu (auto-a2y-9041-disc-2027-01-29) |
| 29 | 2027-01-29 | disc | Infinite Stratos – Staffel 2 | ohneTitel | a | Titel steht im Bestand, Staffel oder Treffer nach dem Fix nicht eindeutig | bleibt Verlust (ohneTeil) |
| 30 | 2026-10-01 | netflix | The Ramparts of Ice | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 31 | 2026-12-18 | tv | Chainsaw Man | tvSerie | c | Fernsehserie, Sendetakt nicht belegt (Plattform) | unverändert (tvSerie) |
| 32 | 2026-12-24 | aniverse | Berserk – Part 2 | ohneTitel | a | 97643 Berserk: Staffel 2 (Part gleich Staffel nicht belegt) | bleibt Verlust (ohneTitel) |
| 33 | 2027-02-05 | disc | Mushoku Tensei: Jobless Reincarnation | mehrdeutig | c | Name passt zu mehreren Titeln | unverändert (mehrdeutig) |
| 34 | 2027-02-05 | disc | The 100 Girlfriends | ohneTitel | a | 162694 / 172258 / 200637 The 100 Girlfriends Who Really … (Kurzname, drei Staffeltitel) | bleibt Verlust (ohneTitel) |
| 35 | 2027-02-19 | disc | Campfire Cooking in Another World with My Absurd Skill | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 36 | 2027-02-19 | disc | Spy x Family | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 37 | 2026-12-04 | netflix | STEEL BALL RUN: JoJo’s Bizarre Adventure | ohneTitel | a | 190327 Phase 1 / 210482 Phase 2-3 (Kurzname, zwei Titel) | bleibt Verlust (ohneTitel) |
| 38 | 2027-02-05 | disc | Clevatess – Vol. 2 | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 39 | 2027-02-05 | disc | Horimiya – Staffel 1 (Gesamtausgabe mit Schuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 40 | 2027-02-05 | disc | Mashle: Magic and Muscles – Staffel 1 (Gesamtausgabe mit Schuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 41 | 2027-02-05 | disc | Mushoku Tensei: Jobless Reincarnation – Staffel 1 (Gesamtausgabe mit Schuber) | ohneTitel | a | Titel steht im Bestand, Staffel oder Treffer nach dem Fix nicht eindeutig | bleibt Verlust (mehrdeutig) |
| 42 | 2027-02-05 | disc | The 100 Girlfriends – Staffel 2 – Vol. 2 | ohneTitel | a | 162694 / 172258 / 200637 The 100 Girlfriends Who Really … (Kurzname, drei Staffeltitel) | bleibt Verlust (ohneTitel) |
| 43 | 2027-02-05 | disc | BOFURI – Staffel 2 (Gesamtausgabe mit Schuber) | ohneTitel | a | 106479 Bofuri: I Don’t Want to Get Hurt … (Kurzname; Staffel 2 nicht eindeutig) | bleibt Verlust (ohneTitel) |
| 44 | 2027-02-05 | disc | Elainas Reise – The Wandering Witch (Gesamtausgabe mit Schuber) | ohneTitel | a | 112609 Elainas Reise (Zusatz „The Wandering Witch“ ist Untertitel) | bleibt Verlust (ohneTitel) |
| 45 | 2027-02-19 | disc | Campfire Cooking in Another World with My Absurd Skill – Staffel 2 (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 46 | 2027-02-19 | disc | Dragon Ball Z – Box 5 | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 47 | 2027-02-19 | disc | Sacrificial Princess and the King of Beasts – Staffel 1 (Gesamtausgabe) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 48 | 2027-02-19 | disc | Spy x Family – Staffel 2 (Gesamtausgabe mit Schuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 49 | 2027-02-19 | disc | To Be Hero X – Staffel 1 (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 50 | 2027-02-19 | disc | Tsukimichi: Moonlit Fantasy – Staffel 1 (Gesamtausgabe mit Schuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 51 | 2026-11-20 | disc | 2.5 Dimensional Seduction – Vol. 4 (Limited Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 52 | 2026-11-20 | disc | Infinite Dendrogram – Vol. 2 (Limited Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 53 | 2026-11-20 | disc | My Love Story with Yamada-kun at Lv999 – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 54 | 2026-11-20 | disc | Spice and Wolf: Merchant Meets the Wise Wolf – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 55 | 2026-12-04 | disc | Bocchi the Rock! – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 56 | 2026-12-04 | disc | Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 57 | 2026-12-18 | disc | Spice and Wolf: Merchant Meets the Wise Wolf – Vol. 2 (Limited Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 58 | 2027-01-15 | disc | Bocchi the Rock! – Vol. 2 (Limited Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 59 | 2027-01-29 | disc | Pokémon – Staffel 14 bis 16 (Limitierte Komplettbox) | ohneTitel | a | 527 Pokémon (Sammeltitel; Staffelbereich einer Box) | bleibt Verlust (ohneTitel) |
| 60 | 2027-01-29 | disc | Inazuma Eleven: Team Oger greift an! | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 61 | 2027-02-26 | disc | Pokémon – Staffel 17 bis 19 (Limitierte Komplettbox) | ohneTitel | a | 527 Pokémon (Sammeltitel; Staffelbereich einer Box) | bleibt Verlust (ohneTitel) |
| 62 | 2027-03-26 | disc | Pokémon – Staffel 20 bis 22 (Limitierte Komplettbox) | ohneTitel | a | 527 Pokémon (Sammeltitel; Staffelbereich einer Box) | bleibt Verlust (ohneTitel) |
| 63 | 2027-04-30 | disc | Pokémon – Staffel 23 bis 25 (Limitierte Komplettbox) | ohneTitel | a | 527 Pokémon (Sammeltitel; Staffelbereich einer Box) | bleibt Verlust (ohneTitel) |
| 64 | 2027-02-25 | disc | Hell Mode | ohneTitel | a | 185262 / 209983 / 217333 (Kurzname, drei Staffeltitel) | bleibt Verlust (ohneTitel) |
| 65 | 2027-02-25 | disc | Berserk | mehrdeutig | c | Name passt zu mehreren Titeln | unverändert (mehrdeutig) |
| 66 | 2026-12-07 | tv | Dragon Ball DAIMA | tvSerie | c | Fernsehserie, Sendetakt nicht belegt (Plattform) | unverändert (tvSerie) |
| 67 | 2027-02-25 | disc | Berserk – The Eclipse Edition | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 68 | 2027-02-25 | disc | Hell Mode | ohneTitel | a | 185262 / 209983 / 217333 (Kurzname, drei Staffeltitel) | bleibt Verlust (ohneTitel) |
| 69 | 2026-12-04 | disc | The Promised Neverland | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 70 | 2026-12-04 | disc | Magia Record | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 71 | 2026-12-04 | disc | Saekano | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 72 | 2026-12-04 | disc | Fate/Grand Order | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 73 | 2027-03-19 | disc | Demon Slave: The Chained Soldier | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 74 | 2027-05-21 | disc | Demon Slave: The Chained Soldier | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 75 | 2026-11-20 | disc | Sailor Moon – Staffel 2 (Limited Steelbook Edition) | ohneTitel | a | Titel steht im Bestand, Staffel oder Treffer nach dem Fix nicht eindeutig | bleibt Verlust (ohneTeil) |
| 76 | 2026-12-04 | disc | Loner Life in Another World – Vol. 1 (Limited Edition mit Sammelschuber) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 77 | 2026-12-10 | disc | Kubo Won’t Let Me Be Invisible – Staffel 1 (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 78 | 2027-03-05 | disc | Kaiju No.8 – Staffel 2 (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 79 | 2026-12-04 | disc | Saekano | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 80 | 2026-12-04 | disc | Magia Record | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 81 | 2026-12-04 | disc | Fate/Grand Order | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 82 | 2026-11-01 | primevideo | Goblin Slayer – Staffel 2 | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 83 | 2026-12-18 | disc | Pokémon: Die Anfänge (Staffel 1 und 2) | ohneTitel | a | 527 Pokémon (Sammeltitel; Staffelbereich „1 und 2“) | bleibt Verlust (ohneTitel) |
| 84 | 2026-12-18 | disc | Pokémon: Gold und Silber (Staffel 3 bis 5) | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 85 | 2026-12-18 | disc | Pokémon: Rubin und Saphir (Staffel 6 bis 9) | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 86 | 2026-12-18 | disc | Pokémon: Diamant und Perl (Staffel 10 bis 13) | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 87 | 2026-12-18 | disc | Pokémon: Schwarz und Weiß (Staffel 14 bis 16) | ohneTitel | a | 9107 Pokémon: Schwarz & Weiß („und“ gegen „&“, Staffelbereich) | bleibt Verlust (ohneTitel) |
| 88 | 2026-12-18 | disc | Pokémon: XY (Staffel 17 bis 19) | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 89 | 2026-12-18 | disc | Pokémon: Sonne und Mond (Staffel 20 bis 22) | ohneTitel | b |  | bleibt Verlust (ohneTitel) |
| 90 | 2026-12-18 | disc | Pokémon: Reisen (Staffel 23 bis 25) | ohneTitel | a | 112153 Pokémon Reisen: Die Serie (Name anders, Staffelbereich) | bleibt Verlust (ohneTitel) |
| 91 | 2027-01-28 | disc | Eureka Seven (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 92 | 2027-01-28 | disc | Isekai Onsen Paradise (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 93 | 2027-01-28 | disc | Lady Oscar (Komplettbox) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 94 | 2027-02-05 | disc | Neon Genesis Evangelion (Special Edition) | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 95 | 2026-11-12 | aniverse | Shaman King – Staffel 4 | ohneTitel | a | Titel steht im Bestand, Staffel oder Treffer nach dem Fix nicht eindeutig | bleibt Verlust (ohneTeil) |
| 96 | 2026-11-19 | aniverse | Wolf Girl and Black Prince – Staffel 1 | ohneTitel | a | Titel steht im Bestand, Kopf ohne Zusatz gleich | zugeordnet, Termin schon belegt (Disc-Index oder Bestand) |
| 97 | 2026-11-02 | adn | I Parry Everything! | handGewinnt | c | Handeintrag mit anderem Tag (Datum) | unverändert (handGewinnt) |
| 98 | 2026-11-03 | netflix | Bass X Machina | mehrdeutig | c | Name passt zu mehreren Titeln | unverändert (mehrdeutig) |
| 99 | 2026-11-20 | disc | Der Flashback des Einäugigen | ohneTitel | a | 185212 Detektiv Conan: Der Flashback des Einäugigen (Name mit Reihenpräfix) | bleibt Verlust (ohneTitel) |
| 100 | 2027-01-15 | disc | As a Reincarnated Aristocrat | mehrdeutig | c | Name passt zu mehreren Titeln | unverändert (mehrdeutig) |
| 101 | 2027-01-15 | disc | Dragon Ball Z | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 102 | 2027-01-15 | disc | Dr. STONE: Science Future | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 103 | 2027-01-15 | disc | Jujutsu Kaisen: Hidden Inventory + Premature Death | ohneTitel | a | 192809 Jujutsu Kaisen: Hidden Inventory / Premature Death – The Movie (Schreibweise „+“ gegen „/“) | bleibt Verlust (ohneTitel) |
| 104 | 2027-01-15 | disc | Re:ZERO | ohneTitel | a | Reihe Re:Zero (u. a. 163134, 189046), Staffel der Disc nicht genannt | bleibt Verlust (ohneTitel) |
| 105 | 2027-01-15 | disc | The Apothecary Diaries | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 106 | 2027-01-15 | disc | The Rising of the Shield Hero | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 107 | 2026-12-18 | disc | Fate/stay night Heaven’s Feel | ohneTitel | a | 20791 / 21718 / 21719 Heaven’s Feel I–III (drei Filme) | bleibt Verlust (ohneTitel) |
| 108 | 2026-12-18 | disc | Fate/stay night Heaven’s Feel | ohneTitel | a | 20791 / 21718 / 21719 Heaven’s Feel I–III (drei Filme) | bleibt Verlust (ohneTitel) |
| 109 | 2027-01-15 | disc | Dragon Ball Z | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 110 | 2027-01-15 | disc | Dr. STONE: Science Future | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 111 | 2027-01-15 | disc | Jujutsu Kaisen: Hidden Inventory / Premature Death | ohneTitel | a | 192809 Jujutsu Kaisen: Hidden Inventory / Premature Death – The Movie (Schreibweise „+“ gegen „/“) | bleibt Verlust (ohneTitel) |
| 112 | 2027-01-15 | disc | The Rising of the Shield Hero | ohneTeil | c | Titel im Bestand, Staffel oder Teil fehlt dort | unverändert (ohneTeil) |
| 113 | 2026-12-18 | disc | Fate/stay night: Heaven’s Feel | ohneTitel | a | 20791 / 21718 / 21719 Heaven’s Feel I–III (drei Filme) | bleibt Verlust (ohneTitel) |

## Belege (Rohausgaben, Prüfer-Auflagen A1 und A3)

### A1: Test gegen die Fassung von origin/zug (Zusatz-Pfad fehlt), `npx tsx pipeline/check-anime2you-produktzusatz.ts`

```
  ✖ Sakamoto Days Vol. 1: Termin am Titel 177709 (nicht am „Teil 2“), Artikeladresse als sources — gefunden: {"releases":[],"belege":[],"verluste":[{"v":{"titel":
  ✖ kein Verlust mehr
  ✖ Horimiya Staffel 1 geht an den Titel ohne Zahl — gefunden: {"gelesen":1,"ohneTitel":1,"uebernommen":0}
  ✖ Spy x Family Staffel 2 geht an den Titel „Staffel 2“, nicht an den ohne Zahl — gefunden: []
  ✖ Mushoku Tensei: zwei Titel gleichen Namens bleiben mehrdeutig — gefunden: {"gelesen":1,"ohneTitel":1,"uebernommen":0}
  ✖ Sakamoto Days – Staffel 2: der Titel trägt keine 2, also ohneTeil statt Termin an Staffel 1 — gefunden: {"gelesen":1,"ohneTitel":1,"uebernommen":0}
6 Zusicherung(en) verletzt.
```

### A1: Mutation 1 (Rückfall auf den Kopf entfernt, in anime2you-uebernahme.ts: return zuordnenGenau(z.kopf, tag, index) wird return 'ohneTitel')

```
  ✖ Sakamoto Days Vol. 1: Termin am Titel 177709 (nicht am „Teil 2“), Artikeladresse als sources — gefunden: {"r
  ✖ kein Verlust mehr
  ✖ Horimiya Staffel 1 geht an den Titel ohne Zahl — gefunden: {"gelesen":1,"ohneTitel":1,"uebernommen":0}
  ✖ Mushoku Tensei: zwei Titel gleichen Namens bleiben mehrdeutig — gefunden: {"gelesen":1,"ohneTitel":1,"uebernomme
  ✖ Sakamoto Days – Staffel 2: der Titel trägt keine 2, also ohneTeil statt Termin an Staffel 1 — gefunden: {"gel
5 Zusicherung(en) verletzt.
```

### A1: Mutation 2 (anime2you-produktzusatz.ts: 'bis' und 'und' unter die Ausgabewörter)

```
  ✖ Gegenprobe: Staffelbereich („Staffel 17 bis 19“) ist keine einzelne Staffel
  ✖ Gegenprobe: „Staffel 1 und 2“ in einer Box
2 Zusicherung(en) verletzt.
```

### A1: Mutation 3 (anime2you-produktzusatz.ts: 'eclipse' und 'the' unter die Ausgabewörter)

```
  ✖ Gegenprobe: fremdes Wort im Zusatz („The Eclipse Edition“)
  ✖ Berserk – The Eclipse Edition: kein Termin, Verlust ohneTitel (fremdes Wort im Zusatz) — gefunden: {"gelesen":
2 Zusicherung(en) verletzt.
```

### A3: Datenbilanz des echten Baus (Bot-Kommentar `pr-datenbilanz`, Kommentar 7444958250, Abruf 05.12.2026 21:00)

```
<!-- pr-datenbilanz -->
## Datenbilanz gegen die Basis (frischer Bau der Basis)

| Kennung | Titel | termin | weg | sprache | titel | Erklärt durch |
|---|---|---|---|---|---|---|
| 1548 | queen-millennia-1548 | + |  |  |  | PR-Text |
| 9041 | infinite-stratos-9041 | + |  |  |  | PR-Text |
| 107420 | infinite-dendrogram-107420 | + |  |  |  | PR-Text |
| 130003 | bocchi-the-rock-130003 | + |  |  |  | PR-Text |
| 177709 | sakamoto-days-177709 | + |  |  |  | PR-Text |

**Summe:** 5 geänderte Titel (termin 5, weg 0, sprache 0, titel 0); erklärt 5, **unerklärt 0**.

- „Bilanz: 5 Titel gewinnen Termin (Disc). Bilanz: 28 Lesungen werden `schonBelegt` statt Verlust (kein Terminwechsel). Zuordnung gegengelesen: je Lesung der gefundene Titel mit Kennung im Bericht und am Zitat (z. B. Sakamoto Days Vol. 1 → 177709, nicht „Teil 2“ 184237; Spy x Family Staffel 2 → 158927; Kaiju No.8 Staffel 2 → 178754; Mushoku Tensei bleibt mehrdeutig).“: passt zur Messung

🟢 Jede Änderung ist erklärt.

```

Zählbasis „25 schon belegt“: 30 gelöste Lesungen minus 5 Titel mit neuem Termin (echter Bau). Die „28“ in der PR-Beschreibung (Abschnitt Datenbilanz, erste Fassung) ist der Wert der Nachrechnung (30 minus 2).
