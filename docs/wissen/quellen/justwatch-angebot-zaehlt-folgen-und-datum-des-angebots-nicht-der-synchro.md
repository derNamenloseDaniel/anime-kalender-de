## JustWatch-Angebote nennen Folgenzahl und Beginn — des Angebots, nicht der deutschen Fassung (19.12.2026)

Gemessen am 19.12.2026 mit der Schnittstelle des Abrufs (`apis.justwatch.com/graphql`, DE, `platform: WEB`, Suche „Black Clover“ und „Frieren“). Die Felder `elementCount`, `newElementCount`, `availableFromTime`, `availableToTime` und `dateCreated` gibt es an jedem Angebot, auch je Staffel (`seasons { offers { … } }`). Der heutige Abruf (`pipeline/fetch-justwatch-audio.ts`, `lib/jw-staffeln.ts`) fragt sie nicht ab.

**Warum sie nicht an die Pille gehen** (Auftrag 19.12.2026, Pillen mit „Fg. a–b · seit TT.MM.JJJJ“):

1. `elementCount` zählt die Folgen des Angebots in irgendeiner Tonspur. Black Clover, Staffel 1 bei Crunchyroll: 170, davon deutsch nur ein Teil; die Zahl sagt nichts über „Fg. 1–7 auf Deutsch“.
2. `availableFromTime` ist der Beginn des Angebots, nicht der deutschen Fassung: Crunchyroll Staffel 2 „2018-10-02“, Amazon-Kanal „2018-08-31“, Frieren Staffel 1 bei Crunchyroll „2026-06-09“ (Untertitel-Start, Synchro kam später). Als „seit“ an einer Synchro-Pille wäre das eine unbelegte Behauptung.
3. JustWatch führt die Staffeln nach eigener Zählung (Black Clover: 5 Staffeln, Staffel 1 und 2 je 51 Folgen). Unser Eintrag 195604 „Staffel 2“ (Herbst 2026, 12 Folgen) hat dort kein Gegenstück; Netflix, Pluto TV, Amazon Video und Disney+ führen die Serie von 2017. Eine Zuordnung nach Nummer ergäbe falsche Zahlen.
4. Viele Angebote tragen `availableFromTime: null` (Netflix, Pluto TV, Kauf).

**Regel:** JustWatch-Werte von Folgen und Beginn kommen nicht an die Pille. Ein „seit“ stammt aus einem belegten Termin des Anbieters (`seitDatumVon`), eine Folgenzahl aus Sprachbereichen oder Terminen (`folgenAuskunft`). Wo beides fehlt, sagt die Legende unter den Pillen einmal, dass keine Quelle es nennt (`detail.legendeOhneAngabe`).

**Inventur der Pillen** (`npx tsx tools/pillen-inventur.ts`, Stand 19.12.2026, 5.055 sichtbare Stream-Pillen, davon 2.403 an Filmen oder einfolgigen Werken): 1.032 Pillen ohne Folgen, 4.548 ohne Datum, 1.013 ohne beides. Bei fast allen Pillen ohne Datum gibt es im Bestand keinen Termin des Anbieters (Prime Video 881, Crunchyroll 378, Netflix 355 Titel; nur 30 Pillen haben einen geschätzten Termin, der als „seit“ nicht zählt). Die Anzeige lässt keine vorhandene Quelle aus.
