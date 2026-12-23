## Fällige Termine nachprüfen (23.12.2026, Issue 7911)

- **Fällig:** Termin der letzten 14 Tage bis heute mit „≈“ oder „offen“, ohne TV und Ausgebliebene (`pipeline/lib/faellige-termine.ts`).
- **JustWatch:** Bis zu 40 fällige Titel kommen im Tageslauf vor alle anderen, je Titel bis zu drei Suchanfragen (höchstens 120 je Lauf); heute Geprüftes nicht erneut.
- **Bestätigen** (`lib/faellig-bestaetigung.ts`): Film oder einstaffelige Komplettserie, Anbieter bzw. Kanal genau, Ton `de`, am Starttag oder danach geprüft. „Offen“ verliert die Sprachfrage, „im Angebot seit“ das „≈“. ADN aussen vor.
- **Widerlegen (Nachtrag zu Issue 7911):** Führt JustWatch die Staffel einen Tag nach dem Start bei anderen Anbietern auf Deutsch, aber nicht beim gemeldeten, ist die Anime2You-Übernahme widerlegt (`widerlegeDurchZweiteQuelle`, still). Ein leerer Abruf, „ohne Treffer“ oder eine nicht eindeutige Staffel widerlegt nichts.
- **Folgestaffeln:** JustWatch führt sie unter der Serie (`bau/faellig-befunde.ts`); DD-53 meldet Handbelege „auf Deutsch“ ohne Weg (23.12.: 2; The Irregular nicht darunter, sein Aniverse-Weg zählt als Prime-Weg).
- **Wochenfolgen:** keine Titelangabe belegt eine Folge; sie bleiben offen, fällige Prime-Titel stehen oben auf der Prüfliste der Erweiterung (`tools/prime-faellig.mjs`).
- **Rückrechnung (123 Fälle, Datensatz vom 23.12.):** 15 bestätigt (JustWatch oder Handbeleg), 1 widerlegt (The Irregular bei Aniverse), 107 offen. Je Fall mit Quelle: [faellig-rueckrechnung-23-12-2026.csv](faellig-rueckrechnung-23-12-2026.csv).
- **Stichprobe (15):** 8 bestätigte, 7 offene gegen die lokalen Daten gelesen, nicht im Netz.
- **Kein Handbeleg für The Irregular Staffel 2:** Die Prime-Seite `B0DPZW2L8B` nennt Prime, Crunchyroll und Kauf, aber keinen Ton in einer eigenen Messung; ein „deutsch“ allein aus JustWatch ist als Handbeleg gesperrt. Die Wege kommen aus JustWatch über die Folgestaffel (PR 7921); der Kaufweg fehlt.
- **Datenbilanz am PR:** erwartet ist eine Änderung: 112300 verliert den Aniverse-Termin (widerlegt).
- **Prime:** JustWatch allein bestätigt dort kein Deutsch (Regel aus PR 7915, DRAMAtical Murder); 20677 bekommt deshalb weder Bestätigung noch Weg.
