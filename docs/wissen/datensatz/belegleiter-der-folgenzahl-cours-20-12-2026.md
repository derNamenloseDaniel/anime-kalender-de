## Belegleiter der Folgenzahl: Cours-Aussagen statt Pauschale (20.12.2026)

Anlass: Daniel, 20.12.2026 („extrem wertvolle erkenntnis … hohe prio“). Devils' Crest stand überall „≈12“ (aniSearch vorläufig), die Quelle (ANN 10.11.2026) sagt aber „two consecutive cours“. Eine Gesamtzahl nennt niemand.

**Leiter** (`shared/folgenzahl-cours.ts`; eine niedrigere Stufe überschreibt nie eine höhere):
1. ausdrückliche Gesamtzahl (Anbieter, AniList bei passendem Jahr, aniSearch ohne „vorläufig“, Disc-Listen): belegt, ohne „≈“
2. Cours-Aussage (`data/laufzeit-aussagen.yaml`): „≈“, `episodeCountSource: 'cours'`, Tatsache in `schedule.cours` (Anzahl, geteilt, Kurzname, Tag), Adresse in `sources`
3. aniSearch „vorläufig“: „≈“
4. Pauschale zwölf: „≈“

**Gespeichert wird die Tatsache, nie die Zahl.** Die Zahl leitet der Bau ab (`wendeCoursAn`, Stufe 2 in `bau/05-releases.ts` und `bau/06-cr-simuldubs.ts`), `episodeCountAssumed` bleibt wahr: alle Leser (Finale-Wache, Tages-Highlight, Katalog-Release, Vermutung-Beleg, Staffelfolge) behandeln sie wie jede andere Annahme, ein „Finale“-Kennzeichen entsteht nie. `raeumeCoursAuf` (`bau/10-termine.ts`) nimmt `cours` weg, sobald die Zahl belegt oder von AniList abgelöst ist.

**Gemessen** (`public/data/titles.json`, beendete TV-Serien ab 2015 mit Saison, Ende und Folgenzahl, n = 778; der AniList-Cache `data/cache/` fehlte in der Cloud-Sitzung; die Cours-Gruppe folgt der Folgenzahl, AniList führt keine Cour-Kennung):

| Gruppe | n | Q1 | Median | Q3 | P10–P90 |
|---|---|---|---|---|---|
| 1 Cour (8–16 Folgen) | 647 | 12 | 12 | 12 | 12–13 |
| 2 Cours (20–30) | 103 | 24 | 24 | 25 | 22–25 |
| 4 Cours (44–56) | 9 | 50 | 51 | 52 | 50–52 |

Häufigste Zahlen: 12×446, 13×133, 24×51, 11×29, 25×25. Entscheidung: **Einzelwert „≈24“, keine Spanne** (vier von fünf Serien mit zwei Cours liegen in 22–25, höchstens zwei daneben; eine Spanne passt nicht in „Folge 3/≈24“, Marke, ICS). Vier Cours: 50 statt Median 51 (nur neun Serien, die niedrigere Zahl erzeugt weniger Termine, die es vielleicht nicht gibt). Drei Cours: 36 = 3 × 12, nicht gemessen.

**Geteilt (Split-Cour):** nur Cour 1 bekommt Termine (12), der Hinweis sagt „– Cour 2 ohne Termin“; es gibt kein erfundenes Datum für Cour 2.

**Falle:** Eine Zahl aus einer Tabelle gesendeter Folgen ist keine Gesamtzahl: en-Wikipedia hatte bei Devils' Crest 9 Zeilen (8 gesendet + 1 angekündigt), TMDB 3, Crunchyroll bei PSYREN 7. `istGesamtzahlGlaubwuerdig(zahl, gesendet, laufend, bestätigt)` ist bei laufender Serie erst ab gesendet + 2 wahr, es sei denn eine zweite Quelle nennt dieselbe Zahl. `pipeline/check-folgenzahl-leiter.ts` (check:bestand) meldet solche Fälle mit Zahl.

**Anzeige:** Tooltip an „Folge 3/≈24“ („2 Cours laut ANN, 10.11.2026“), Legende im Panel („≈: abgeleitet aus …“), ICS-Beschreibung („Folgenzahl geschätzt: …“). Die Kennungen der Termine (`slug@Datum`) bleiben; aus 12 werden 24 Termine, die zwölf neuen tragen „≈“.

**Stufe 2 (eigener PR, offen):** automatische Auswertung der Cours-Aussagen aus den News-Sammlern (Anime2You, ANN, Natalie) mit Zählung der stillen Ausfälle. Bis dahin Handpflege in `data/laufzeit-aussagen.yaml`; Wortlaut und Tag müssen am Eintrag stehen.
