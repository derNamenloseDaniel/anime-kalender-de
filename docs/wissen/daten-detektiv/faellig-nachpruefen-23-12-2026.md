## Fällige Termine nachprüfen (23.12.2026, Issue 7911)

- **Fällig:** Termin der letzten 14 Tage bis heute mit „≈“ oder „offen“, ohne TV und Ausgebliebene (`pipeline/lib/faellige-termine.ts`).
- **JustWatch:** Bis zu 40 fällige Titel kommen im Tageslauf vor alle anderen, je Titel bis zu drei Suchanfragen (höchstens 120 je Lauf); heute Geprüftes nicht erneut.
- **Bestätigen** (`lib/faellig-bestaetigung.ts`): Film oder einstaffelige Komplettserie, Anbieter bzw. Kanal genau, Ton `de`, am Starttag oder danach geprüft. „Offen“ verliert die Sprachfrage, „im Angebot seit“ das „≈“. ADN aussen vor.
- **Widerlegen:** nie aus JustWatch, ein fehlendes Angebot belegt nichts. Ausbleiben nur nach den vorhandenen Regeln (`lib/ausgeblieben.ts`).
- **Wochenfolgen:** keine Titelangabe belegt eine Folge; sie bleiben offen, fällige Prime-Titel stehen oben auf der Prüfliste der Erweiterung (`tools/prime-faellig.mjs`).
- **Rückrechnung (123 Fälle, Datensatz vom 23.12., mit der Meldetag-Regel):** 30 bestätigt (alle Meldetag, Anime2You), 0 über JustWatch zusätzlich, 0 widerlegt, 93 offen (78 Wochenfolgen, 7 Discs, 7 mit unbelegtem deutschem Ton, 1 Prime- und 1 Disney+-Termin ohne Beleg). Je Fall mit Quelle: [faellig-rueckrechnung-23-12-2026.csv](faellig-rueckrechnung-23-12-2026.csv).
- **Stichprobe (15):** 8 bestätigte: Veröffentlichungstag der Meldung = Starttag in allen; bei Motto To Love-Ru führt JustWatch (06.12., vor dem Start) noch den ADN-Kanal, kein Widerspruch zum Aniverse-Start. 7 offene: Grund je Fall nachvollzogen. Geprüft gegen die lokalen Daten, nicht im Netz.
