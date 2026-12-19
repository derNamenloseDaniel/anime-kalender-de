<!-- Fortsetzung von „Lösungskarte: Wege zu vollen Daten (21.11.2026)“ (Teil 2 von 6), Teil 1: loesungskarte-wege-zu-vollen-daten-21-11-2026.md -->
### Je Mängelart

Spalte „gemessen“: offene Titel, für die der Weg heute einen Wert hätte. „Obergrenze“ heißt: Wert liegt vor, die Übernahme scheitert an einer bewussten Regel (geteilte Kennung, Staffelzählung), die erst zu prüfen ist.

**fsk (1.222 offen; 1.116 AniList, 104 aniSearch-Zeilen, 511 mit Synchro-Weg)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) JustWatch `altersangabe` | 13 (alle bei Titeln, deren TMDB-Kennung mehrere Titel teilen → `tmdbMehrdeutig`, zu Recht verworfen); 1.023 offene haben `ohneTreffer` | — | — | ausgeschöpft |
| (a) TMDB `fsk` | dieselben 13 (geteilte Kennung: Mehrteiler Sailor Moon Eternal, Psycho-Pass SS, Code Geass Akito) | S | niedrig | Handzeilen oder Regel „alle Teile einer TMDB-Sammelkennung tragen denselben Wert → übernehmen“; 13 |
| (a) ADN `age` | 10 (0/6/12/16/18, `fskFromAdnAge`) | — | — | ja, am Termin (`termin`, PR 7407) |
| (c) Ableitung aus dem Franchise, gleiches Format, nur Freigaben (nicht `fskQuelle`), nur wenn alle Geschwister denselben Wert haben | **359** (29 %); Gegenprobe Leave-one-out an 397 Titeln mit Freigabe: 94,0 % richtig, 12 zu niedrig, 12 zu hoch | S–M | mittel (3 % zu niedrig) | **ja, gekennzeichnet** als `fskQuelle: 'franchise'`. Rang hinter Freigabe und JustWatch. Ohne Formatbedingung 548 Titel, aber nur 88,4 % richtig — verworfen |
| (b) FSK-Datenbank | Hochrechnung 08.10.: ~800 der damals 1.683 | M | Recht | nur mit schriftlicher Zustimmung der FSK (Impressum); Abruf am 08.10. von Daniel eingestellt. Anfrage an die FSK ist der einzige Weg zum großen Rest |
| (b) OFDb, schnittberichte.com, bluray-disc.de | nicht messbar (Hosts in der Cloud-Sitzung gesperrt) | ? | ? | Prüfauftrag von einer Sitzung mit Netz (robots, AGB, Disc-FSK je Titel) |

Rest nach (a)+(c): ~850, überwiegend Disc-/TV-Altbestand (1.022 der 1.222 haben `deErstausgabe`) — ohne FSK-Datenbank oder Disc-Datenbank nicht schließbar.

**sprecher (370 offen; 158 mit Synchro-Stream, 212 nur mit Erstausgabe)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) aniSearch-Sprecher | 36 mit deutscher Besetzung, alle an aniSearch-Kennungen, die mehrere Titel führen (Bündel, z. B. 6300, 8303) — zu Recht nicht zugeordnet; 332 mit leerer deutscher Liste | — | — | ausgeschöpft |
| (c) Bündel-Besetzung an alle Teile, gekennzeichnet | 36 | S | mittel (Besetzung je Teil kann abweichen) | nur als Hand-Entscheidung je Bündel |
| (b) de.wikipedia, Abschnitt „Synchronisation“ | Stichprobe 8 Synchro-Titel: 4 mit passender Seite und Sprechertabelle (Yū Yū Hakusho, Baki, Ron Kamonohashi, Ranma ½), 2 Fehltreffer der Suche, 2 ohne Seite; hochgerechnet ~80 der 158, unbekannt für die 212 Altfälle | M–L (Tabellenparser, Staffel-Zuordnung, Attribution CC BY-SA) | mittel | **ja, als neue Quelle mit Handzuordnung Seite→Titel** |
| (b) Deutsche Synchronkartei | — | — | Recht | nein (untersagt, 11.08.2026) |
| (b) synchrondatenbank.de | — | — | Recht | nein (frei nur über 30 Jahre) |

**banner (310 offen)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) `tmdb-banner.json` | 6 mit Bild, alle geteilte TMDB-Kennung | — | — | nein |
| (c) Banner eines anderen Franchise-Teils | **242** (78 %) | S | niedrig (Schmuckbild, Wirkung 1) | **ja**, nur Titel mit Franchise, Teil mit eigenem Banner gleichen Formats zuerst |
| Rest | 68 | — | — | Ausnahme „kein-banner-bekannt“ (22.11.2026): 29 mit `null` in `data/tmdb-banner.json` und ohne Banner im Franchise; 39 bleiben offen (38 nie bei TMDB gesucht, 1 mit TMDB-Bild ohne Übernahme) |

**laufzeit (307 offen; 146 AniList, 158 aniSearch-Zeilen, 3 Eigentitel)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) `anisearch-eintraege.json` `min` für aniSearch-Zeilen | **155** von 158; Gegenprobe: 17 von 17 gleich `runtimeMin` | S (eine Zeile in `ergaenzeAnisearchTitel`) | sehr niedrig | **ja, zuerst** |
| (a) AniList `duration` als Rückfall | **50 von 50** Stichprobe haben einen Wert → ~146; Gegenprobe an 50 Titeln mit aniSearch-Laufzeit: 44 auf ±2 min gleich, 6 bis 6 min kürzer | S | niedrig | **ja**, nur wo aniSearch nichts hat |
| (c) Franchise | Leave-one-out 48,5 % richtig | — | hoch | nein |

Erwartet: ~301 von 307.

**folgentitel (294 offen; 97 mit Synchro-Weg; nur deutsche Titel zählen, F57 vom 24.10.2026)**
