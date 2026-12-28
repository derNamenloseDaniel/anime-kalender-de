## Jahreswechsel durchgespielt (28.12.2026, N191)

Die gebaute Seite mit gestellter Browser-Uhr (Berlin): 31.12. 20:00, 31.12. 23:59 offen über Mitternacht, 01.01. 00:30 und 12:00, 03.01. 23:30, 04.01. 00:30, je 390 und 1280 px. Der Bestand ist der vom 28.12.; die [Zeitprobe](zeitprobe-25-12-2026.md) fährt Bau und Bestandsprüfungen, sieht aber weder die Oberfläche noch die Sammler.

| Fund | Folge | Stand |
|---|---|---|
| Reihenliste im Panel verglich nur das Jahr | am 01.01. verlieren 10 kommende Teile ihr „ab <Tag>“ (The One Piece, Shrek 5) | behoben (`reihen-inhalt.tsx`) |
| Saison: Satz zählte alle Zeilen | „63 Serien … mit deutscher Fassung oder Ankündigung“ statt 3, bis zum ersten Bau des Jahres | behoben (`saisonHinweis`) |
| Gegenprobe der Artikel-Lesung verwarf jeden Tag vor dem Artikeljahr | „seit dem 28. Dezember“ im Januar-Artikel: Vorschlag weg | behoben (`anime2you-vorschlag.ts`) |
| tv.de „31.12., 23:40“ beim Abruf am 01.01. | Sendung käme als 31.12.2027 in den Bestand | behoben (`baldImTv`) |
| Folgentitel von aniSearch: Drei-Tage-Takt nur für `jpYear` ab dem laufenden Jahr | 55 Titel von 2026 ohne Folgentitel (26 aus dem Herbst) fallen auf 90 Tage zurück | offen |
| Saisonseite nach dem ersten Bau: die 60 offenen Japan-Starts stehen in keinem Reiter mehr | „Aktuelle“ zeigt nur 3 Serien | behoben: Sie bleiben bis zum Ende ihrer Saison unten in „Aktuelle“ (`saison-datei.ts`) |

**Ohne Befund:** Kopf, Spanne und „heute“ der Woche samt KW 53 und KW 1, Blättern in Woche und Monat, offene Seite über Mitternacht, News (Jahr erscheint an Tagen von 2026, entfällt an denen von 2027), Datenbank (Abzeichen, Jahresfilter), Verpasst, Entdecken, Patch Notes, Abo. Feeds: 3.639 Termine, keine doppelte UID, kein falscher Starttag, UIDs ab 05.01. an vier Tagen gleich. Newsletter der Wochen ab 28.12. und 04.01.: richtige sieben Tage mit Jahr.

**Regel:** Wer „künftig“ oder „vergangen“ wissen will, vergleicht den Tag, nicht das Jahr; ein Jahr ergänzt nur `jahrOhneAngabe` (`pipeline/lib/kalender-tag.ts`) oder, im Fließtext, `findDates`. Prüfungen: `pipeline/check-jahreswechsel-anzeige.ts`, `pipeline/check-jahr-ohne-angabe.ts`.
