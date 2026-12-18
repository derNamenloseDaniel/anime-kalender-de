<!-- Fortsetzung von „Kein Weg auf eine Datenbank — Videoload über die MagentaTV-Kennung (22.09.2026)“ (Teil 2 von 3), Teil 1: kein-weg-auf-eine-datenbank-videoload-ueber-die-magentatv.md -->
**Joyn-Fenster bei ProSieben-MAXX-Anime** (gemessen 22.09.2026 an der Dragon-Ball-Super-Seite von
15:41 Uhr, Folgen 108–127, einmaliger Abruf vor Kenntnis des TDM-Vorbehalts): Jede Folge ist bei Joyn
**genau zur Sendezeit auf 7MAXX** online (`airdate`, deckungsgleich mit tv.de: 126/127 am 21.09.
17:05/17:30). Ende ab Folge 112 (ausgestrahlt ab 09.09.) ausnahmslos am **29. Tag nach der Ausstrahlung,
23:59 Uhr** (16/16). Ausnahme 108–111 (03./04.09., die ersten zwei Sendetage): Ende nach genau 19 Tagen
zur Uhrzeit. Daraus lässt sich das Fenster aus den tv.de-Sichtungen rechnen, mit „≈" gekennzeichnet;
Daniel prüft die Ausnahme am 22.09. um 17:30 (Folge 108 soll wegfallen).
**Nachtrag, gleiche Messung:** Die Enden von 108–111 liegen exakt auf dem Sendeende der Folge **+20**
(108 → 22.09. 17:30 = Ende 128; 109 → 18:00 = Ende 129; 110/111 → 23.09. 17:30/17:55 = Ende 130/131).
Vermutete Regel: **rollendes Fenster von 20 Folgen**, höchstens bis Sendetag + 29 (23:59) — ab 112 gibt es
keine Folge +20 mehr (131 ist das Finale), dort greift die Frist. Beleg steht aus (Daniel, 22.09. 17:30).
**Messpunkt 107** (Daniel, 22.09.2026 16:48, Google-Vorschau + Aufruf): online am 02.09.2026, Adresse
`/serien/dragon-ball-super-dpp50bwivlve/3-107-f-will-rache-eine-ueberaus-tueckische-falle` (entspricht dem
vorhergesagten Schema), am 22.09. HTTP 404. Widerlegt „29 Tage für alle"; passt zu „20er-Fenster" und
ebenso zu „19 Tage bei den frühen Folgen" — beide sagen den 21.09. voraus, unterscheiden sich erst später.
**Gebaut 22.09.2026:** `build.ts` hängt an den Joyn-Weg `fenster` (je Folge ab/ende aus den tv.de-Sichtungen
von ProSieben MAXX, Nummern über Wikipedia); `web/src/lib/joyn.ts` rechnet beim Anzeigen „≈ Fg. 126–127 ·
Fg. 128 ab 17:05". Gegenprobe gegen die Joyn-Messung: 126/127 Beginn und Ende 4/4 gleich. Erstsichtungen
zwischen 0 und 5 Uhr gelten nicht als Start (Nachtblock 20.09. = Wiederholung von 116–125) — deshalb fehlen
Folgen, deren Erstausstrahlung vor dem Beginn unseres tv.de-Verlaufs (19.09.) lag. Ohne Fenster zeigt eine
Joyn-Pille keine Folgenzahl mehr (vorher die des ganzen Titels, bei DBS „131 Fg.").
**Messpunkt Yaiba, 01.12.2026 (Daniel, Bild der Joyn-Serienseite):** Folge 1 „Folge vom 05.11.2026“ noch 3 Tage, 2 (06.11.) noch 4, 3 (09.11.) noch 7:
Ende = Sendetag + 29 (04.12., 05.12., 08.12.), deckt sich mit `fenster[].ende` im Bestand (24 Folgen). **Ablaufwarnung (gebaut 01.12.2026):**
`joynAblauf()` (`web/src/lib/joyn.ts`) nennt unter der Joyn-Pille die offenen Folgen mit dem frühesten Endtag („Folge 1 nur noch bis 04.12.“, am Endtag „heute 23:59“), wenn der
höchstens 7 Tage entfernt liegt; gerechnet beim Anzeigen gegen die Uhr, geschätzte Fenster (obere Grenze) zählen nicht. Die Frist `JOYN_FRIST_TAGE`
(29) steht im Bau (`pipeline/bau/13-1-joyn-fenster.ts`); belegt nur für ProSieben MAXX (Dragon Ball Super, Yaiba), andere Sender der Gruppe erst nach Messung.
**Messpunkt Yaiba, 04.12.2026 (Daniel, Bild der Joyn-Serienseite):** Folge 1 (05.11.) „Noch bis 23:59 online“, 2 (06.11.) „Noch 1 Tag“,
3 (09.11.) „Noch 4 Tage“, 4 (10.11.) „Noch 5 Tage“ — wieder Sendetag + 29. Seitdem steht die Warnung ohne „≈“; „≈“ bleibt geschätzten
Fenstern (vor der ersten verlässlichen Sichtung) vorbehalten. Der Bau rechnet für jeden Titel mit ProSieben-MAXX-Ausstrahlung und Joyn-Weg
gleich: Ende = Sendeende von Folge +20, wenn das früher liegt (tägliche Titel wie Dragon Ball Super), sonst Sendetag + 29 um 23:59.
Belegt sind beide Regeln nur an Dragon Ball Super (+20) und Yaiba (29 Tage); Tooltip und `pipeline/check-joyn-ablauf.ts` nennen bzw. prüfen beide.

**MOTN kennt für Deutschland 13 Dienste** (`/v4/countries/de`, gemessen 22.09.2026, 1 Anfrage; Kontingent
456/1000 im September): netflix, prime (addon/buy/rent/free/subscription), disney, hbo, apple (addon/buy/
rent/subscription), paramount, mubi, curiosity, wow (addon), plutotv, crunchyroll, rtl, zee5. Für die
„(über TMDB)"-Pillen taugt MOTN damit nur bei **Apple TV** (9) und **Paramount+** (4); Google Play, YouTube,
maxdome, MagentaTV, Sky Store, Rakuten, freenet, Kino On Demand, Shahid, Videoload führt es nicht.
**Messpunkt 22.09.2026 17:31 (Daniel, von Hand):** 108 um 17:30 weg — exakt mit dem Sendeende von 128
(20er-Fenster bestätigt). 128 (7MAXX 17:05–17:30) fehlte um 17:25 und 17:28, war um 17:31 da: **abrufbar ab
Sendeende**, nicht ab Sendebeginn — Joyns `airdate` ist der TV-Termin. Adresse
`3-128-bis-zum-bitteren-ende-vegetas-stolz-bpah02evn044` (Schema bestätigt, mit Kennung). Die Pille rechnet
seitdem Beginn = Sendebeginn + 25 Minuten.
