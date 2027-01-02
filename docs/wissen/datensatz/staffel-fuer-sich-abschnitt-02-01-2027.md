## Die Staffelliste passt nicht, die einzelne Staffel schon (02.01.2027)

Ursache „Staffelaufteilung des Anbieters klären“: 227 Meldungen, ein Satz, dahinter sechs Seiten. Bei allen scheiterte die Rechnung über die ganze Liste.

| Seite | Anbieter | Bei uns | Woran es lag |
|---|---|---|---|
| Netflix 70155547 | SpongeBob Staffel 8, 9, 11 mit je 26 | 52, 47, 51 | Liste beginnt bei 8, Doppelfolgen |
| Netflix 70287700 | Feuerwehrmann Sam 14, 15 mit je 26 | 26, 26 | Liste beginnt bei 14; der Beleg stand schon |
| Netflix 81580433 | Emily Erdbeer 1, 2 mit je 20 | 20, 40 | Doppelfolgen, und die Serie von 2003 hängt an derselben Adresse |
| Netflix 81099976 | Titipo 1, 2 mit je 13 | 26, 26 | Doppelfolgen, zwei Anime ohne gemeinsame Reihe |
| Disney+ b4164759 | Welpen Freunde 1, 2 mit je 8 | 50, 60 | Es ist der „Spielspaß mit den Welpen-Freunden“ (8, 8), dessen Beleg schon stand |
| Netflix 81397437 | Rainbow High 2, 3 mit je 5 | 15, 18 | Folgen heißen „Teil 1“ bis „Teil 5“: bleibt offen |

**Regel** (`pipeline/lib/staffel-abschnitt.ts`), nur wo bisher nichts ankam und nur bei Netflix und Disney+: Jede Anbieter-Staffel sucht für sich ihren Abschnitt, also eine Staffel eines Cartoons oder einen ganzen Anime. Die Folgenzahl muss passen, und dazu müssen die Folgentitel (ab zwei, vier von fünf) oder die Staffelnummer hinführen. Ein Folgentitel, der woanders hinzeigt, sperrt den Weg über die Nummer. Alle Folgen müssen dasselbe sagen.

- **Doppelfolgen zählen in Teilen.** Netflix schreibt „A / B“ und „A/B“. In einer Staffel aus Doppelfolgen ist eine Folge ohne Schrägstrich eine lange: TMDB zählt sie mal als eine, mal als zwei (SpongeBob 8: 21 + 5 sind dort 52). Manche Staffel zählt TMDB wie Netflix (Emily Erdbeer 1); dann gilt die gleiche Zahl.
- **Gezählt wird wie in `data/cartoon-folgen.json` (TMDB).** JustWatch schneidet PAW Patrol anders (60, 49, 50), die Titel von Staffel 8 lägen dann in zwei Staffeln.
- **Nicht bei Prime:** Dort ist „Staffel 1“ oft nur die Vorgabe der Seite. Nummer und Folgenzahl allein waren in 8 von 48 Gegenproben falsch.

**Der Grund sagt jetzt, was fehlt:** „Staffel 2 (5 Folgen) von „Rainbow High“: unsere Staffel 2 hat 15“. „Steht nicht in der Staffelliste des Anbieters“ heißt: Die Folgen gehören zu einer anderen Serie, die Netflix danach abspielte (unter Mission Scooby-Doo liegen elf Staffeln, darunter Archer).

**Seit dem 02.01.2027 auch davor:** Passt die Folgensumme nicht, schreibt der übliche Weg keine Nummer des Anbieters mehr ohne Versatz hin (Beat Bugs Staffel 3 stand auf 1–26 statt 53–78): `docs/wissen/datensatz/netflix-nummer-nur-mit-versatz-02-01-2027.md`. „Alle Folgen müssen dasselbe sagen“ gilt seither nur noch, wo der Anbieter anders zählt als wir.
