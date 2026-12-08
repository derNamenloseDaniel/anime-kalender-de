# Durchsatz zug: wo die Zeit zwischen erstem Prüfer-ok und Merge bleibt (08.12.2026)

Auftrag durchsatz-zug-messung-0812. Nur gemessen, nichts geändert. Alle Uhrzeiten UTC und aus API-Daten.

## Grundlage

- 38 PRs mit Basis `zug`, gemergt von 2026-12-07T12:00Z bis 2026-12-08T16:32:42Z (REST `search/issues`, `is:merged merged:>=…`). Jeder hat ein Prüfer-ok.
- Je PR: `issues/<n>/timeline` (committed mit Eltern und Committer-Zeit, head_ref_force_pushed, merged, Prüfer-Kommentare) und `commits/<sha>/check-runs?check_name=PR-Prüfkette` für den Kopf des ersten ok und alle späteren Köpfe. 156 REST-Abrufe (Budget 400). Force-Pushes: keine.
- Rohdaten und Skripte lagen im Scratchpad der Sitzung (nicht im Repo).

## Zerlegung

Zeitraum je PR: erstes `ok` des Prüfers (`github-actions[bot]`) bis `mergedAt`, zerlegt nach Köpfen.

- **a Kette**: Nachzug-Kopf, von seiner Commit-Zeit bis zum Ende der `PR-Prüfkette` (schließt das Warten auf den Start ein).
- **b Prüfer**: Nachzug-Kopf, Kette grün bis neues ok zu diesem Kopf.
- **c Merger-Takt**: ok und grüne Kette am Kopf, der dann gemergt wurde, bis zum Merge.
- **d Rest**, aufgeteilt in **d1** (ok und grüne Kette an einem Kopf, der danach noch einen Nachzug bekam: Warten, bis der Nachzug kam) und **d2** (eigene Commits nach dem ok, rote Kette bis zum nächsten Kopf).
- Nachzug = Merge-Commit mit zwei Eltern, der zweite von zug. Belegt per `git merge-base --is-ancestor <eltern2> origin/zug` nur für 37 von 70; zug wurde inzwischen umgeschrieben (main zeigte beim Holen `forced update`), die übrigen 33 Eltern fehlen lokal oder sind nicht mehr Vorfahr. Diese 33 zähle ich über die Commit-Nachricht (`Merge branch 'zug'`, `Merge origin/zug`, `Merge remote-tracking branch 'origin/zug'`, `Merge: zug in`) als Nachzug, Spalte „unbelegt“. Ob ein Nachzug „rein“ war (Baum = automatischer Merge, keine eigene Änderung), habe ich **nicht** nachgerechnet.
- **Unsicher**: Die Push-Zeit liefert die API nicht; als Beginn eines Kopfes gilt die Committer-Zeit. Bei den Merger-Nachzügen liegt sie Sekunden nach dem vorigen Merge, also nah an der Push-Zeit; bei Hand-Commits kann sie früher liegen.
- ¹ #6201, #6210, #6214: am Merge-Kopf kam das eigene ok erst **nach** dem Merge (12:44, 12:45, 13:07 bei Merge 12:35, 12:36, 12:53). Kette grün bis Merge ist dort als c gezählt; gemergt wurde also mit dem ok eines früheren Kopfes.

## Tabelle (Minuten)

| PR | Nachzüge (davon Eltern-Vorfahr unbelegt) | andere Köpfe | a Kette | b Prüfer | c Merger-Takt | d Rest (d1 / d2) | gesamt |
|---|---|---|---|---|---|---|---|
| #6309 | 0 (0) | 0 | 0 | 0 | 1 | 0 (0 / 0) | 1 |
| #6288 | 1 (0) | 0 | 6 | 1 | 29 | 335 (335 / 0) | 371 |
| #6287 | 2 (0) | 0 | 11 | 3 | 15 | 302 (302 / 0) | 331 |
| #6286 | 1 (0) | 0 | 7 | 4 | 31 | 275 (275 / 0) | 317 |
| #6285 | 1 (0) | 0 | 6 | 1 | 12 | 261 (261 / 0) | 279 |
| #6283 | 1 (0) | 0 | 7 | 1 | 10 | 241 (241 / 0) | 258 |
| #6282 | 1 (0) | 1 | 5 | 0 | 21 | 215 (199 / 16) | 241 |
| #6281 | 2 (0) | 0 | 12 | 2 | 16 | 175 (175 / 0) | 205 |
| #6280 | 1 (0) | 0 | 6 | 1 | 15 | 102 (102 / 0) | 124 |
| #6279 | 2 (0) | 0 | 38 | 3 | 17 | 102 (102 / 0) | 160 |
| #6278 | 2 (0) | 0 | 13 | 4 | 15 | 38 (38 / 0) | 70 |
| #6276 | 0 (0) | 0 | 0 | 0 | 6 | 0 (0 / 0) | 6 |
| #6273 | 3 (0) | 6 | 14 | 4 | 3 | 127 (78 / 49) | 147 |
| #6270 | 0 (0) | 0 | 0 | 0 | 0 | 0 (0 / 0) | 0 |
| #6267 | 0 (0) | 0 | 0 | 0 | 19 | 0 (0 / 0) | 19 |
| #6265 | 1 (1) | 0 | 12 | 1 | 1 | 74 (74 / 0) | 88 |
| #6264 | 0 (0) | 0 | 0 | 0 | 4 | 0 (0 / 0) | 4 |
| #6260 | 0 (0) | 0 | 0 | 0 | 20 | 0 (0 / 0) | 20 |
| #6257 | 0 (0) | 0 | 0 | 0 | 41 | 0 (0 / 0) | 41 |
| #6256 | 2 (2) | 0 | 40 | 1 | 1 | 16 (16 / 0) | 58 |
| #6255 | 0 (0) | 0 | 0 | 0 | 4 | 0 (0 / 0) | 4 |
| #6254 | 0 (0) | 0 | 0 | 0 | 27 | 0 (0 / 0) | 27 |
| #6253 | 0 (0) | 0 | 0 | 0 | 26 | 0 (0 / 0) | 26 |
| #6252 | 0 (0) | 0 | 0 | 0 | 25 | 0 (0 / 0) | 25 |
| #6251 | 0 (0) | 0 | 0 | 0 | 14 | 0 (0 / 0) | 14 |
| #6224 | 1 (1) | 0 | 20 | 2 | 0 | 85 (85 / 0) | 107 |
| #6220 | 8 (3) | 0 | 106 | 68 | 33 | 1229 (1229 / 0) | 1437 |
| #6219 | 7 (3) | 0 | 149 | 68 | 6 | 1148 (1148 / 0) | 1372 |
| #6217 | 6 (5) | 1 | 85 | 66 | 4 | 1012 (1012 / 0) | 1167 |
| #6216 | 6 (3) | 0 | 68 | 78 | 16 | 1213 (1213 / 0) | 1375 |
| #6215 | 10 (4) | 0 | 110 | 75 | 14 | 1122 (1122 / 0) | 1321 |
| #6214 ¹ | 2 (2) | 0 | 21 | 8 | 7 | 698 (698 / 0) | 735 |
| #6210 ¹ | 1 (1) | 0 | 12 | 0 | 8 | 717 (717 / 0) | 737 |
| #6208 | 2 (2) | 0 | 27 | 26 | 7 | 1001 (1001 / 0) | 1061 |
| #6206 | 3 (2) | 0 | 39 | 32 | 8 | 1067 (1067 / 0) | 1146 |
| #6204 | 3 (3) | 0 | 23 | 35 | 14 | 1061 (1061 / 0) | 1133 |
| #6201 ¹ | 1 (1) | 0 | 7 | 0 | 15 | 753 (753 / 0) | 775 |
| #6186 | 0 (0) | 0 | 0 | 0 | 5 | 0 (0 / 0) | 5 |
| **Summe** | 70 (33) | 8 | 844 | 485 | 510 | 13370 (13305 / 66) | 15210 |
| **Median** | 1.0 | 0.0 | 7.1 | 1.2 | 14.3 | 114.7 (102.0 / 0.0) | 153.9 |

Anteile an 15 210 min gesamt: a 5,5 %, b 3,2 %, c 3,4 %, d1 87,5 %, d2 0,4 %.

## Was in d1 steckt

- **Elf PRs #6201–#6220** (Tests lib-direkt, erstes ok 2026-12-06 23:40 bis 2026-12-07 01:01) tragen 11 021 der 13 305 min d1. Davon 7 114 min allein in der ersten Lücke: vom ersten ok bis zum nächsten Kopf, der bei zehn der elf zwischen 12:13 und 12:20 kam (rund 11,5 h je PR; bei #6217 kamen schon 00:48/00:49 ein eigener Commit und ein Nachzug, der nächste Kopf dann 12:19). Warum in der Nacht zum 07.12. kein Nachzug kam, zeigen diese Daten **nicht** (Merger-Protokoll nicht gelesen).
- Danach bekamen dieselben PRs bis zu zehn Nachzüge (#6215), weil zug sich unter ihnen weiterbewegte; jeder Nachzug brachte ein neues ok, gemergt wurde erst Stunden später.
- **Ohne diese elf** (27 PRs): gesamt 2 951 min, Median 58 min je PR; a 196, b 28, c 378, d1 2 283, d2 66.
- **Reihe in der Nacht zum 08.12.** (#6280 bis #6288, Label `nacht-merger`): 9 Merges von 01:16:20 bis 05:33:13, im Mittel 32 min Abstand. Der nächste Nachzug-Commit kam jeweils 14–26 s nach dem vorigen Merge. Je Takt danach: Kette 5–7 min, einmal 18 min (a), Prüfer-ok 0–7 min nach Kettenende (b), dann 10–31 min bis zum Merge (c). Die übrigen PRs der Reihe warteten in d1, ok am alten Kopf, bis sie dran waren (#6288: 335 min).

## Antwort zu 4: Übernimmt der Merger ein ok vom Vorgängerkopf?

Ja, laut Code, für jeden **reinen Basis-Merge**, nicht nur für den Union-Nachzug:

- `tools/nacht-merger-wahl.mjs:62–72` `freigabe(kommentare, kopf, vorgaenger)`: hat der Kopf selbst weder Urteil noch Nachtrag (`freigabeKopf`, Z. 41–53, `urteilDa`), zählt das Urteil des nächsten Vorgängers, der eins hat; „aendern“ dort bleibt nicht frei. Hat der neue Kopf schon ein eigenes Urteil, entscheidet nur dieses.
- Benutzt in `kandidat` (Z. 260–261, Rückgabe `freigabeFehlt`) und `nachzugGrund` (Z. 280–286, DIRTY → Union-Nachzug nur bei Freigabe auch über Vorgänger).
- `tools/nacht-merger.mjs:266–271` `pruefeKandidat`: bei `freigabeFehlt` holt `mitVorgaengern` (Z. 252–260) die Vorgänger und fragt `kandidat` erneut; gilt für alle Kandidaten, Basis zug eingeschlossen (dort entfällt APPROVED, `nacht-merger-wahl.mjs:238`).
- Vorgänger = `vorgaengerKette` in `tools/nacht-merger-union.mjs:72–81` über `reinerBasisMerge` (Z. 62–69): genau zwei Eltern, der zweite ist Vorfahr von `origin/<basis>`, und der Baum ist genau der automatische Merge (Union-Attribute des zweiten Elters). Laut Kommentar Z. 60 zählt auch ein update-branch-Nachzug von GitHub. Höchstens 3 Stufen (`VORGAENGER_TIEFE`, Z. 16). Ein Merge mit Handauflösung oder eigener Zeile zählt nicht.
- `freigabeVerworfen` (`nacht-merger-wahl.mjs:299–309`) ruft `freigabe` **ohne** Vorgänger; es greift nur bei `REVIEW_REQUIRED` (main-Ruleset), auf zug nach Z. 238 nicht.
- **Unsicher**: `reinerBasisMerge` verlangt, dass der zweite Elter Vorfahr der **jetzigen** Basis ist. Wird zug umgeschrieben (wie hier gemessen: 33 Nachzug-Eltern nicht mehr Vorfahr), bricht die Kette ab und das alte ok zählt nicht.
- Seit wann auf main: `git log --format='%h %cI %s' -- tools/nacht-merger-wahl.mjs` auf `origin/main` zeigt nur zwei Commits, die Vorgänger-Logik (`vorgaenger = []`) zuerst in `2ca52763 2026-12-07T19:53:55+01:00` (Betreff „… (#6204)“), also 18:53:55Z. main wurde umgeschrieben, die frühere Geschichte ist dort nicht mehr sichtbar.
- **Widerspruch, offen**: #6201, #6210, #6214 (Label `nacht-merger`) wurden 12:35–12:53Z ohne eigenes ok am Merge-Kopf gemergt, also vor diesem main-Stand. Ob der Merger dafür die Vorgänger-Regel aus einem anderen Stand hatte oder anders freigab, zeigen die Daten nicht. Nach 18:53Z hatte jeder gemergte Nachzug-Kopf ein eigenes ok vor dem Merge; ob die Vorgänger-Regel dabei je entschied, sagt nur das Merger-Protokoll.

## Was am meisten kostet

87,5 % der gemessenen Zeit (13 305 von 15 210 min, Median 102 min je PR) ist d1: der PR hat ok und grüne Kette, ist aber hinter zug und wartet, bis er seinen Nachzug bekommt; davon gehen 7 114 min auf eine einzige Nachtlücke von rund 11,5 h bei elf PRs, deren Ursache diese Messung nicht zeigt. Ohne diese Lücke bleibt d1 trotzdem der größte Anteil, weil die Reihe nur einen PR nach dem anderen nachzieht und mergt (gemessen etwa 32 min je Takt), und jeder wartende PR die Takte aller vor ihm abwartet. Innerhalb eines Takts ist c (Merger-Takt, 10–31 min) größer als Kette (meist 5–7 min) und Prüfer (0–7 min), sodass ein schnellerer Prüfer oder die Übernahme des alten ok laut diesen Zahlen höchstens wenige Minuten je Takt sparen würde.
