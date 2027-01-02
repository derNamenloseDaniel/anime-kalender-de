# Miraculous: Reihenfolge der Folgentitel (18.12.2026)

## Befund

- **Staffel 4 (10016892) trug die Titel der TMDB-Staffel 5** (Evolution, Multiplikation, Zerstörung …; 22 Folgen). Ursache: `tmdbFolgentitel` wählte die TMDB-Staffel nur nach Folgenzahl (26) und Jahr; `jpYear` von Staffel 4 ist 2022 (koreanische Ausstrahlung), TMDB-Staffel 5 beginnt 2022-10-24. Die Container-Stufe (`tmdbStaffelFolgentitel`) hatte das Jahr schon seit PR 3604 ausgeschlossen, die Eigenstufe nicht.
- **Regel behoben:** Heißt ein Titel „… Staffel N“ (N ≥ 2) und führt TMDB eine Staffel N, gilt nur diese (`pipeline/bau/folgentitel-tmdb.ts`). Zählt TMDB anders (keine Staffel N), bleibt Name/Länge/Jahr. Test: `pipeline/check-tmdb-folgentitel-staffel.ts`, Mutationsprobe: ohne Fix schlägt der neue Fall an.
- **Reichweite:** Von 25 Titeln mit „Staffel N“ und eigenem TMDB-Eintrag war nur dieser eine betroffen (Simulation alt gegen neu über `public/data/titles.json` und `data/tmdb-folgen.json`).

## Reihenfolge je Staffel (Abruf 18.12.2026)

Der Datensatz folgt der **deutschen Staffelreihenfolge wie bei fernsehserien.de und TMDB** (Staffel 1 bis 4 je 26/25/26/26 Folgen), nicht der Produktionsreihenfolge.

| Staffel | fernsehserien.de gegen Datensatz | de.wikipedia | TMDB (de) |
|---|---|---|---|
| 1 | 26 von 26 gleich | 17 von 17 vorhandenen gleich (26.11.) | gleich, 9 Eigennamen nur englisch |
| 2 | 25 von 25 gleich, **Nummer + 1** (Weihnachtsfolge ist dort 2.01, bei uns eigener Titel 10012133) | gleich, ebenfalls + 1 | gleich, 10 Eigennamen nur englisch |
| 3 | 26 von 26 gleich | gleich (22/22 am 26.11.) | gleich |
| 4 | 26 von 26 Nummern gleich, Titel 25/26 anders | **andere Zählung**: nur 6 von 26 Nummern gleich (Produktionsreihenfolge) | gleich bis 24, 25/26 anders benannt |

- Staffel 4, Folge 25/26: TMDB „Risiko (Der letzte Angriff der Schattenmotte - Teil 1)“ gegen „Shadow Moths Falle (1)“ bei fernsehserien.de und Wikipedia. Nummer belegt, Titel **unsicher**; der Bau behält den TMDB-Titel.
- Staffel 5 und 6 sind seit dem 02.01.2027 eigene Titel (5000005 und 5000006, `data/eigene-titel.yaml`), weil aniSearch sie nicht führt. Staffel 5 zählt 26 Folgen wie TMDB, Netflix (13 + 13) und Amazon (7 + 6 + 7 + 6, gleiche Reihenfolge wie TMDB); die 27. ist das Special „Aktion“. Bei Staffel 6 zählt TMDB anders als fernsehserien.de und de.wikipedia (TMDB 1 „Illustrhater“, dort „Climatiqueen“), Amazon wieder anders. Der Datensatz folgt TMDB wie bei den übrigen Staffeln; die Nummern sind damit **unsicher**, die Titel belegt.
- Staffel 2 „Zombiezou“ (TMDB, fernsehserien.de) gegen „Zombizou“ (Wikipedia): zwei gegen eine Quelle, Schreibweise bleibt.

## Lehre

Eine Zuordnung nach Name, Folgenzahl und Jahr belegt die **Reihenfolge nicht**. Bei Serien mit mehreren Staffeln unter einer TMDB-Kennung gilt die Staffelzahl im Namen, und die Nummernfolge wird gegen eine zweite deutsche Quelle (fernsehserien.de) gelesen, bevor Titel gefüllt werden.
