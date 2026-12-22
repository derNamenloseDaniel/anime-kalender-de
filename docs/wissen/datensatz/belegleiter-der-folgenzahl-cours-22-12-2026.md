## Belegleiter der Folgenzahl: Cours-Aussage statt Pauschale (22.12.2026)

Anlass: Daniel, 20.12.2026 (Devils' Crest stand „≈12“, die Quelle sagt „two consecutive cours“). PR 7623 baute die Ableitung (`mitCoursZahl`), PR 7625 parallel ein zweites Mal; hier ist beides auf `mitCoursZahl` zusammengeführt (Issue 7764, Abschnitt 3).

**Leiter**, eine niedrigere Stufe überschreibt nie eine höhere:
1. Gesamtzahl von Anbieter, AniList (passendes Jahr) oder aniSearch ohne „vorläufig“: ohne „≈“
2. Cours-Aussage (`data/curated/cours.yaml`): „≈“, `episodeCountSource: 'cours'`
3. aniSearch „vorläufig“: „≈“
4. Pauschale zwölf: „≈“

**Wo:** kuratierte Termine `bau/05-releases.ts`, Crunchyroll-Simuldubs `bau/06-cr-simuldubs.ts`, beide über `mitCoursZahl`. Liegt eine gesehene Folge über der Zahl, gilt die gesehene (`hebeFolgenzahlAufBeobachtung`, in 06 die Untergrenze), die Herkunft `cours` entfällt.

**Hinweis und Adresse:** `schreibeCoursHinweise` läuft in `bau/10-termine.ts` vor dem Auffalten, wenn alle Belege gesetzt sind. Nur wo die Zahl dann noch aus der Aussage stammt, stehen `zahlHinweis` („2 Cours laut …, Datum“: Tooltip auf der Karte, Zeile in der Kalenderdatei) und die Adresse des ersten Belegs in `sources`. Ein Aufräumschritt ist dadurch nicht nötig.

**Split-Cour (`art: geteilt`):** Termine nur bis zum Ende des Teils, in dem die höchste gesehene Folge liegt (`coursPlanbar`). Vorher zählte `mitCoursZahl` alle Teile, der Wochentakt wäre über die Pause gelaufen. Heute kein Eintrag mit `geteilt`.

**Laden:** Ein unvollständiger oder doppelter Eintrag bricht den Bau ab; vorher fiel er still weg.

**Folgen je Cour** (Messung aus PR 7625, `titles.json`, beendete TV-Serien ab 2015, n = 778): ein Cour (n = 647) Median 12, zwei (n = 103) Median 24 mit P10–P90 22–25, vier (n = 9) Median 51. Darum `je: 12` und ein Einzelwert statt einer Spanne.

**Falle:** Eine Tabelle gesendeter Folgen (en-Wikipedia, TMDB, Crunchyroll bei laufender Serie) ist keine Gesamtzahl.

**Offen, Quelle nicht selbst gelesen** (Hosts aus der Cloud gesperrt, nur Suchtreffer vom 22.12.2026): The Vermilion Mask (195571) und Magic Knight Rayearth (178868), beide geteilt; PSYREN widersprüchlich. Erst nach dem Lesen der Quelle eintragen.
