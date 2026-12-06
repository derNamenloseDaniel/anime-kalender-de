# Joyn-Fenster-Lücke gemessen (04.12.2026)

Methode: Stand `origin/zug` (Kopf 4fc90636), `public/data/titles.json` (2.926 Titel), `releases.json`, `data/tv-programm.json` (tv.de-Lauf 04.12.2026 06:01 UTC), Wikipedia-/TMDB-Folgenlisten. Zählung per Skript (Scratchpad `jf-an/m2.mjs`), Ursachen von Hand gegen die Rohdaten gegengeprüft. Keine Abrufe von joyn.de, api.joyn.de, fernsehserien.de, wunschliste.de.

## Zählung (75 Titel mit Joyn-Weg in `streams[]`)

| Gruppe | Anzahl | Inhalt |
|---|---|---|
| (a) hat `streams[].fenster` | 4 | One Piece (21), Detektiv Conan (235), Solo Leveling: Arise from the Shadow (176496), YAIBA (177476) |
| (b) MAXX lief in den letzten 29 Tagen, kein Fenster | 3 | Eyeshield 21 (15), Dragon Ball (223), Yashahime (118399) |
| (c) keine TV-Sichtung des Titels | 65 | Joyn-Katalog; 47 „kostenlos“, 18 „abo“ (Joyn Plus); 22 teilen die Joyn-Adresse mit einem Geschwistertitel (`sharedWith`) |
| (d) anderer Grund | 3 | ProSieben FUN statt MAXX: Akame ga Kill (20613), Dororo (101347), Hell’s Paradise (128893) |

„Letzte 29 Tage“ = ab 05.11.2026. Letzte MAXX-Sichtung: Eyeshield 14.11., Yashahime 16.11., Dragon Ball 20.11. Ein Fenster würde bis 13.–19.12. laufen, die Lücke betrifft also noch aktuelle Titel.

Beleg je Beispiel: `public/data/titles.json` → Titel → `streams[platform=joyn].fenster` (a: vorhanden; b/c/d: fehlt); TV-Bezug aus `public/data/releases.json` (`platform:"tv"`, `schedule.observed`, `folgenBelegt`).

### (a) Beispiele
One Piece 29 Fenster (19 geschätzt), Conan 56 (19 geschätzt), Solo Leveling 2: 6 (1 geschätzt), YAIBA 24 (0 geschätzt, Handtermin mit `sendeplanBelegt`).

### (b) Ursache: `folgenBelegt` fehlt
| Titel | Sichtungen MAXX | `folgenBelegt` | Grund |
|---|---|---|---|
| Eyeshield 21 (15) | 34 (20.09.–14.11.) | nein | TMDB-Liste führt nur „Folge 1, 2 …“, keine Wikipedia-Liste: Titelabgleich trifft nicht |
| Dragon Ball (223) | 81 (24.09.–20.11.) | nein | Wikipedia-Liste (153 Folgen) da, aber 18 von 154 MAXX-Sendungen tragen keinen Folgentitel (Nachtblock) und weitere ~7 Titel weichen ab („Yamchu gegen Jacky Chun“) |
| Yashahime (118399) | 28 (07.10.–16.11.) | nein | Wikipedia-Liste (48) da, aber ca. 7 von 29 Titeln treffen nicht exakt („Hisui, der Youkai-Jäger“, „Nanahoshis Mini-Galaxie“, „Kampf bei Neumond (1)“) |

Die Näherung der Trefferzahlen nutzt Kleinschreibung/Zeichenbereinigung, nicht `folgenKern`/`aehnlicherKern`; die echte Rate liegt gleich oder besser. Die Pipeline ließ sich im Messordner nicht laufen (keine `node_modules`), die Aussage „mindestens eine Sendung ohne Nummer“ ist daher für Dragon Ball (18 ohne Titel) sicher, für Yashahime und Eyeshield eine Vermutung aus dem Rohabgleich.

### (c) Beispiele (alle ohne TV-Release)
Frieren (154587), Mob Psycho 100 (21507), The Promised Neverland (101759, abo), Hyouka (12189), Clannad (2167), Fruits Basket (105334), Dr. Stone (105333), Log Horizon (17265), Tokyo Revengers (120120, abo).
22 davon teilen die Adresse mit einem Titel mit MAXX-Bezug oder Geschwister (z. B. Yashahime 131264, Solo Leveling 151807, My Hero Academia 21459 und 104276 mit der Adresse `joyn.de/serien/my-hero-academia`): Das Fenster liegt nur beim einen Titel (Solo Leveling 176496), nicht bei 151807.

### (d) Beispiele
Akame ga Kill (1 Sichtung 16.11., FUN, `folgenBelegt` true), Hell’s Paradise (13 Sichtungen bis 16.11., FUN, `folgenBelegt` true), Dororo (14 Sichtungen bis 16.11., FUN, ohne `folgenBelegt`). Alle drei Joyn-Zugang „abo“. Der Filter schließt sie aus, bevor irgendetwas geprüft wird.

## Ursachen mit Datei:Zeile

1. **Alles-oder-nichts bei der Folgenzuordnung.** `pipeline/lib/tv-termine.ts:405`: `mitWiki = zugeordnet.every((x) => x !== undefined)`. Eine einzige Sendung ohne Folgentitel oder mit abweichendem Titel setzt den ganzen Termin auf „nicht belegt“ (`folgenBelegt` bleibt aus, Zeile 486), und `pipeline/bau/13-1-joyn-fenster.ts:41` (`!r.folgenBelegt`) überspringt ihn. Betrifft Dragon Ball, Yashahime, wahrscheinlich Eyeshield 21 (b).
2. **Nur MAXX.** `13-1-joyn-fenster.ts:34`: `SENDER = new Set(['prosieben maxx'])`, geprüft in Zeile 41. ProSieben FUN (Dororo, Hell’s Paradise, Akame) fällt heraus, gewollt („andere Sender erst nach Messung“, Kommentar Zeile 17). Lücke (d).
3. **Nachtblock-Filter.** `13-1-joyn-fenster.ts:50`: Erstsichtung vor 05:00 zählt nicht als Start. Folgen, die der Verlauf nur nachts sah, bekommen kein Fenster (Absicht, Kommentar Zeilen 15–19). Wirkt bei Dragon Ball (Sendungen 01:55, 02:15), wo wegen Ursache 1 ohnehin kein Fenster entsteht.
4. **Zuordnung über den Titel, nicht über die Joyn-Adresse.** `13-1-joyn-fenster.ts:43–44` sucht den Joyn-Weg am `titleId` der Sichtung. Teilen mehrere Titel eine Joyn-Adresse (`sharedWith`), trägt nur der Titel mit Sichtung das Fenster (Solo Leveling 151807 ohne, 176496 mit; My Hero Academia Staffel 6 [139630] hat 3 MAXX-Sichtungen 18.–20.11., aber keinen eigenen Joyn-Weg, nur die Staffeln 1 und 4 haben ihn).
5. **Verlauf endet.** Die letzte MAXX-Sichtung in `data/tv-programm.json` ist der 20.11.2026 18:50, andere Sender laufen bis 03.12. Ob MAXX danach keinen Anime sendet oder der Abruf abriss, ist ungeprüft (siehe unten).
6. **Zeitraum.** Der tv.de-Verlauf beginnt 16.09. (Sendungen), MAXX 20.09. Titel mit Ausstrahlungsbeginn davor (Conan, One Piece) bekommen die 19 Vorgängerfolgen als „geschätzt“ (Zeilen 70–86).

Nebenfund: Dragon Ball Super (21175) lief bis 23.09. mit 16 Sichtungen, hat im Bestand aber keinen Joyn-Weg (nur Disney+, Prime, ADN). Der Fall, der das Fenster begründete (docs/wissen/quellen.md, Abschnitt Joyn), kann so kein Fenster mehr zeigen. Gleiches gilt für Gachiakuta, One Piece Log: Fish-Man Island Saga und My Hero Academia Staffel 6 (MAXX-Sichtungen, kein Joyn-Weg; der Joyn-Weg wird über JustWatch/`verweise-von-hand.yaml` gesetzt, nicht aus dem TV-Programm).

## (c): richtig ohne Warnung?

Teilweise. Für ein echtes Dauerangebot ohne Ablauf ist „kein Fenster“ richtig. Aber:
- Kein einziger der 75 Joyn-Wege trägt ein Ablaufdatum: `endsAt` fehlt in allen Feldlisten (Felder der 65: `platform,url,zugang,dub,dubAbgeleitet/dubBeleg,sharedWith,herkunft`). JustWatch liefert keines (docs/wissen/quellen.md: Joyn zeigt oft nur ein rollendes Fenster, Frieren: 5 Folgen), die Joyn-Seite selbst trägt `endsAt`, darf wegen des TDM-Vorbehalts aber nicht gelesen werden.
- Besucher sehen bei (c) „kostenlos auf Joyn“ ohne Hinweis, dass einzelne Folgen verfallen. Das ist **nicht** durch Dauerangebot gedeckt, sondern ungemessen. 47 der 65 sind „kostenlos“ (AVOD), dort ist der Verfall am wahrscheinlichsten, 18 sind Joyn Plus (SVOD).
- Das Projektziel „nichts behaupten, was nicht belegt ist“ spricht dafür, (c) als „Dauer ungewiss“ zu behandeln, nicht als „läuft nicht ab“. Das ist eine Bewertung, kein Messwert.

## Vorschläge je Ursache

1. Teilzuordnung zulassen: Sendungen ohne Treffer überspringen und nur die zugeordneten Folgen als `observed` führen, `folgenBelegt` pro Folge statt pro Termin. Erst messen, ob Umordnung der Folgen dabei die Fensterlogik (Folge +20) verfälscht; Verhaltensänderung, eigener Commit. Alternativ für Eyeshield die ADN-Nummern (bereits Rückfall, `08-news-tv.ts:144`) und Dragon Ball den Nachtblock ausnehmen.
2. FUN erst nach Messung (Daniel hat keinen FUN-Joyn-Beleg): eine Handmessung wie bei Yaiba (Joyn-Seite von Hand, Tage zählen), danach `SENDER` erweitern.
3. Nachtblock: bleibt, bis ein Beleg Joyn-Termine für Nachtfolgen zeigt.
4. Fenster über `sharedWith`-Gruppe an alle Titel mit gleicher Adresse hängen (oder den Leser prüfen, ob er die Gruppe schon zusammenführt: **ungeprüft**, Lesekette bis zur Pille nicht verfolgt).
5. tv.de-Verlauf: Lücke nach 20.11. prüfen (siehe unten).
6. (c): Ablaufdatum nur über erlaubten Weg; JustWatch bietet kein `endsAt`. Ohne Erlaubnis von Joyn bleibt ein Hinweis „Dauer ungewiss“ für „kostenlos“-Wege.

## Ungeprüft

- Ob MAXX nach dem 20.11. keinen Anime mehr sendet oder der Abruf nichts fand (nicht gegen tv.de gelesen).
- Echte Trefferrate des Titelabgleichs (`nummerFuer`, `aehnlicherKern`) für Yashahime und Eyeshield: Pipeline lief nicht (keine `node_modules`), nur Rohdaten-Näherung.
- Ob die Pille `sharedWith`-Geschwister schon zusammenführt.
- Ob Joyn-Fenster für ProSieben FUN dieselbe Frist (+29 Tage) haben.
- Ob die 65 Katalogtitel real ablaufen (keine Joyn-Abrufe).

Schätzung vs. Ist: Schätzung 20 min; Ist nicht aus zwei Zeitstempeln gemessen (Startstempel zu spät gesetzt), grob 15–20 min.

Rückblick: gut: Zählung per Skript, Rohdaten statt Pipeline. Schlecht: Pipeline im Messordner nicht lauffähig. Unerwartet: Dragon Ball Super hat keinen Joyn-Weg mehr. Vorschlag: Prüfer-Skript, das je Joyn-Titel mit TV-Sichtung den Grund für fehlendes Fenster als Zahl ausgibt (ein Zähler statt Handmessung).
