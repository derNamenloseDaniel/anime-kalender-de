## Disc: Die einzige Quelle nennt inzwischen einen anderen Tag (02.01.2027, N261)

**Regel.** Ein Tag, den nur eine überholte Quelle trug, gilt nicht weiter als belegt.

| Fall | Folge im Bau |
|---|---|
| Einzige Quelle ist eine aniSearch-Artikelseite und nennt heute einen anderen Tag | dieser Tag gilt, früher wie später (`pipeline/lib/disc-einzige-quelle.ts`) |
| Sie nennt einen Platzhalter (31.12., Monat ohne Tag) oder alle Quellen nennen einen anderen Tag | der Termin trägt „≈“ (`pipeline/lib/termin-nur-ueberholt.ts`, alle Arten außer Fernsehen) |
| Sie beschreibt eine ausländische Ausgabe | der Termin entfällt (`pipeline/lib/disc-auslandsausgabe.ts`) |

Dieselbe Frage stellt `pipeline/check-termin-nur-ueberholt-bestand.ts` am Bestand: ohne Ausnahmeliste, ohne Uhr.

**Gezählt** (1260 Termine, 02.01.2027): genau sechs, alle Disc. Drei Ursachen, warum sie stehen blieben:

- Der Vergleich in `disc-anisearch-datum.ts` ordnet über die Nummer (Vol., Box) zu. Filme und Gesamtausgaben haben keine.
- Er misst aniSearch am Lesetag einer anderen Quelle. Ist aniSearch die einzige, gibt es keinen, und es blieb beim alten Tag.
- `tageVorher` („schon weiter“, N254) endet 30 Tage nach dem Termin und verlangt deutschen Ton.

**aniSearch ohne Flagge heißt nicht deutsch.** Die Vorschläge hielten jede Ausgabe ohne Landesflagge für deutsch. aniSearch setzt die Flagge oft später (207793 gb, 210609 us) oder nie. Im Artikelbestand (9463 Artikel) stehen rund 150 ausländische Discs, sieben davon mit Flagge. Kennzeichen: EAN aus den USA, Großbritannien, Japan oder Australien, kein deutscher Ton, und weder Verlag noch Firma (erste sieben Stellen der EAN) führt unter solchen EANs je deutschen Ton. Die EAN allein reicht nicht: LEONINE, Universum, Warner und peppermint verkaufen deutsche Discs mit amerikanischer oder britischer EAN. Crunchyrolls deutsche Discs haben 7630017…, die amerikanischen 0704400….

**Titelseite schlägt Artikel-Lesung.** Setzt der Bau den Tag der Titelseite, zieht `ausgabeAm` mit (`ausgabeFolgtTitelseite`); sonst stellte eine Lesung vom Oktober den alten Tag wieder her.

**Offen:** Der Weg „aniSearch“ (Kaufen) an einem Titel kann weiter auf eine ausländische Ausgabe führen (I Parry Everything!, Vampire Princess Miyu). Er entsteht aus `data/disc-ausgaben.json`, nicht aus dem Termin.
