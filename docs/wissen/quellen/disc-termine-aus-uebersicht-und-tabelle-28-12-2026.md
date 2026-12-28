## Neue Disc-Termine aus Monatsübersicht und Verschiebungstabelle (28.12.2026, N186)

Bis dahin änderten Verschiebungstabellen nur vorhandene Termine, und die Zeilen der Übersicht „Disc-Neuheiten <Monat>“ bestätigten nur. Eine Ausgabe, die nur dort steht, fehlte still. Jetzt macht Phase 08 daraus einen Termin (`pipeline/lib/disc-aus-uebersicht.ts`, Slug `auto-uebersicht-<Kennung>-vol<N>`, ohne Tag, damit er eine Verschiebung überlebt).

**Bedingungen, alle nötig:** genau ein Titel (Abgleich der Claude-Lesungen, `titelUndTeil`), Staffel passt, Film oder Serie passt, bekannter deutscher Verlag an der Zeile, Produktseite, ein Tag je Artikel. Bei Tabellen liegt der neue Tag höchstens 183 Tage hinter dem alten, denn sie nennen kein Jahr. Nennt aniSearch für den Band einen anderen Tag, entsteht kein neuer Termin, weil niemand weiß, welcher Tag jünger ist (Takamine Vol. 3). Und keine Disc desselben Titels kann dieselbe Ausgabe sein (`pipeline/lib/disc-ausgabe-vergleich.ts`): Band 2 neben Band 1 ist neu, ein Steelbook neben der Standardausgabe am selben Tag nicht. Handeinträge werden nie geändert.

**Je Ausgabe gilt der jüngste Artikel.** Alles andere steht mit Grund in `data/proposals/nicht-zugeordnet.json` (Quelle „Disc-Liste“), die Zahlen in einer Protokollzeile des Baus.

**Gelesen wird mehr als vorher:** Übersicht und Tabelle liefern je Zeile die Produktseite (`kauf`), Tabellen dazu den Verlag ihrer Überschrift (`pipeline/lib/disc-zeilen-zusatz.ts`). Tabellen der letzten 90 Tage liest der Sammler dafür einmal nach (`verschiebungenMitZusatz`).

**Zweiter stiller Ausfall:** Nannte ein Handeintrag die Übersicht als Quelle, fiel sie nach ihrem letzten Tag aus dem Vorrat (`bleibtImVorrat`), so die vom November mit 48 Zeilen. Sie bleibt jetzt 90 Tage über ihre letzte Zeile hinaus.

**Gemessen am 28.12.2026** gegen den Bestand vor N185 (neun Artikel seit 02.10., 214 Zeilen, 128 Ausgaben): 110 gedeckt, 6 an einem anderen Tag, 3 mit anderem aniSearch-Tag, 5 ohne genauen Titel, 1 unklar, 3 neu: When Will Ayumu (29.01.2027, von N185 gleich eingetragen), Bikini Warriors und Peter Pan (beide 10.12.2026, KSM Anime). aniSearch nennt für die beiden letzten denselben Tag.

Bündel über mehrere Titel („Magia Record – Staffel 1 bis 3“) bleiben Handarbeit.
