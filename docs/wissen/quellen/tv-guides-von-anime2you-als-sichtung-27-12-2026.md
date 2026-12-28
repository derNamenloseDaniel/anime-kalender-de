## TV-Guides von Anime2You als Sichtung (27.12.2026, N170)

Ersatz für tv.de (HTTP 403 seit dem 06.11.2026) bei **ProSieben MAXX** und **ProSieben FUN**, seit 28.12.2026 auch für die Lücken im RTL+-Programm bei **Super RTL** und **TOGGO plus** (Beyblade X fehlte dort am 19. und 26.12.). Jede Woche erscheint ein Artikel „TV-Guide: Anime im deutschen Fernsehen in KW n/JJJJ“ mit Sender, Tag, Uhrzeit, Titel und Folgennummer.

**Ablauf:** `data:tv-programm` (Stundenlauf) sucht über die REST-Schnittstelle die acht jüngsten Guides und liest nur neue und geänderte (`tv-guide-abruf.ts`); lesen wir mehr aus einem Guide, steigt `LESART`, und alle werden einmal neu gelesen. Sie stehen roh unter `guides` in `data/tv-programm.json`, 120 Tage lang. Titel, Staffel und Zählung ordnet erst der Bau zu (`tv-guide-sendungen.ts`); ein Titel, den der Bestand später bekommt, zählt ohne neuen Abruf.

**Regeln**

- Die Programmseite geht vor. Führt sie auf dem Sendeplatz (±10 Minuten) schon eine Sendung, fällt die des Guides weg. Zusammengelegt wird in `tv-guide-termine.ts`; keine Sichtung der Programmseite geht verloren.
- Wiederholungen, Originalton und „Kein Anime“ zählen nicht. Mehrere Tage in einer Zeile gelten nur bei gleich vielen Folgen.
- Ende = Beginn der nächsten Zeile. Fehlt sie oder liegt sie über 240 Minuten später, bleibt das Ende offen.
- Der Guide zählt über Staffeln durch („My Hero Academia“ 114 = Staffel 6, Folge 1). Unter einem Staffelnamen zählt er wieder ab 1 („Pokémon Horizonte: Wunder in Sicht“ 5 = Folge 141, `GUIDE_STAFFELN`).
- Ein Termin von Hand (`data/curated/tv-2026.yaml`) bekommt aus dem Programm neue Sendetage und je Folge die Uhrzeit (`tv-hand-belege.ts`). `observed` und `zeiten` von Hand bleiben, `time` (die Ankündigung) weicht. `check-tv-zeiten-bestand.ts` nennt jeden Tag, was im Kalender fehlt oder anders steht.

**Zählung:** Der gemeinsame Zeitraum KW 45 bis 47 zeigt, wo der Guide anders zählt als unsere Folgenliste:

| Titel | Guide gegen tv.de | Folge |
|---|---|---|
| Detektiv Conan (MAXX) | 13 von 13 verschieden (177 gegen 166): jeder Teil eines Mehrteilers zählt | nur Sendetage, eigener Termin `…-guide` |
| Dororo (FUN) | 3 von 4 verschieden, in KW 49 springt der Guide zurück | nur Sendetage |
| alle übrigen vergleichbaren | gleich | Folgennummer gilt |

Der Bau misst das bei jedem Lauf. Eine neue Abweichung steht im Protokoll und gehört in `ZAEHLT_ANDERS`, weil die Vergleichssendungen nach 120 Tagen wegfallen.

**Widersprüche** (anderer Titel auf dem Platz, dieselbe Folge an zwei nahen Tagen, Titel ohne Eintrag, Staffel offen) nennt das Bauprotokoll mit „TV-Guide:“. Stand 27.12.2026: zwei, Dragon Ball 71 und 72 (Guide 13.11., tv.de 15.11.; es bleibt der 15.11.).

**Nicht genutzt:** Disney Channel („Yuna & Stitch“ zählt der Guide anders als tv.de, bei drei Staffeln wäre die Staffel geraten), FAST-Kanäle, ORF 1.
