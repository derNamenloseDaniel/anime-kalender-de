<!-- titel: Patch Notes 05.12.: Texte (Einträge vom 04.12.) -->
<!-- zweig: patchnotes/2026-12-04 -->
Täglicher Lauf des Patch-Notes-Autors für den 04.12.2026. Geprüft gegen main (Kopf 758248020, Bestand 04.12. 22:27 UTC) und live (`meta.json` mit demselben Bestand, Bundle `index-GlObky-x.js`, „Deploy auf GitHub Pages“ für 758248020 grün). Stempel 2026-12-03 → 2026-12-04. Nicht mergen, die Hauptsitzung prüft.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/joyn-ablauf-bei-dragon-ball.yaml`: „Joyn-Ablauf jetzt auch bei Dragon Ball“ / „Im Detail-Panel: welche Folgen bei Joyn noch abrufbar sind“ → „Dragon Ball: sehen, welche Folgen Joyn noch zeigt“ / „Im Detail-Panel, samt Hinweis, wann Folgen verschwinden“, neu `highlight: true` (einziger Höhepunkt des Tages) und `link: '#/datenbank?t=223'`. „Joyn-Ablauf“ ist ein Wort aus dem Code. Probe: Dragon Ball (223) trug am Bestand vor den Merges (bc9779271) kein Joyn-Fenster, jetzt 71, davon 10 geschätzt; offen sind heute Folge 63–70 und 73–82, die ersten enden am 08.12. Main und live gleich. Zahlen stehen nicht im Text, weil sie täglich wandern.
- `data/patchnotes/joyn-ablauf-minutengenau.yaml`: „Joyn-Warnung nennt den letzten Tag jetzt sicher“ (ohne Untertitel) → „Joyn-Warnung nennt den letzten Tag ohne ≈“ / „Folgen bleiben bis zum 29. Tag nach der Ausstrahlung“. „Sicher“ sagte nicht, woran man es merkt. Die Frist steht so im Hinweis der Seite (`detail.joynAblaufTitel`). Live: im Bundle steht „nur noch bis {bis}“ ohne ≈.
- `data/patchnotes/datenbank-liste-steht-frueher-bei-direktaufruf.yaml`: Untertitel „Reihen-Angaben laden erst nach dem Titelbestand“ → „Im Test am Handy gut eine Sekunde früher“, Text gleich. Der alte Untertitel nannte die Maßnahme. Zahl aus der Messung in PR 5844: Median 12,01 s → 10,86 s (gedrosseltes Handy, 8 Läufe je Stand), also ein Zuwachs von 1,15 s, hier nicht nachgemessen. Der Preis aus demselben PR steht nicht im Eintrag: Reihenname und Reiter erscheinen im Panel rund 2,3 s später.
- `data/patchnotes/anbieter-punkt-im-filter-folgt-dem-thema.yaml`: „… passt zum hellen Thema“ / „Der grüne Punkt ist im hellen Thema etwas dunkler“ → „… passt zum hellen Design“ / „… im hellen Design etwas dunkler“. Die Seite nennt es „Helles Design“ (`kopf.hell`). Live: `var(--ak-gut)` steht im Bundle `AktiveFilter-DjBYV6_V.js`.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-03 → 2026-12-04.

Unverändert nach Prüfung: `sinbad-film-2-deutscher-titel` (21368 zeigte vorher den englischen Namen, jetzt „Die Abenteuer des jungen Sinbad – Movie 2: Die magische Wunderlampe“, main und live gleich). Die fünf Einträge aus dem Vorrat, die PR 5835 freigegeben hat und die darum den 04.12. tragen, hat der Lauf von gestern schon umgeschrieben.

## Vorrat (2 → 2)

- bleibt: `tv-folgennummern-aus-adn` (PR 5838, seit 04.12.). Probe nicht erfüllt: `auto-15-tv-prosieben-maxx` in `public/data/releases.json` ist gegenüber dem Stand vor dem Merge unverändert (34 Sichtungen, durchgezählt 1–34, `episodeCountNurGesichtet`), „Der Götterbote“ steht in keiner Datei unter `public/data/` außer einer Folgenliste. Seit dem Merge liefen mehrere Bestandsbauten.
- bleibt: `deutsche-sprachausgabe-erkannt` (PR 5772, seit 03.12.). Probe nicht erfüllt: In `data/proposals/anime2you.json` tragen von drei Meldungen mit „deutscher Sprachausgabe/Vertonung“ weiter zwei `unklar`, wie gestern und vorgestern.

## Merges des Tages ohne Eintrag (88 PRs gesichtet)

- 5933, 5920, 5844, 5836, 5830: bringen ihren Eintrag mit. 5838: Vorrat angelegt (siehe oben). 5835: Patch-Notes-Pflege selbst.
- 5821: zu Recht keine. Sichtbar ist nur Yuna & Stitch am Disney Channel: der Termin trägt statt 24 durchgezählten Sichtungen jetzt 16 mit Lücken (1–3, 6–10, 14, 17–19, 22–25). Das ist Folge der Quarantäne von Titel 8964 und der Sammler-Rücknahme (PR 5908, 5943), kein Gewinn für Besucher.
- 5948: zu Recht keine, weil nur die Suchliste der Browser-Ergänzung und ein Bestandsvergleich.
- 5884, 5845, 5827: zu Recht keine, weil Trailer-Abruf und Bestandsvergleich; keine Datei unter `data/` geändert.
- 5902: zu Recht keine, weil nur ein Datenfehler-Fall abgefangen wird, der im Bestand nicht vorkommt.
- 5824: zu Recht keine, weil nur die Metazeile DTSTAMP der Kalenderdateien.
- 5928, 5922, 5956: zu Recht keine, weil Sammler-Warnzeile und CI.
- 5949, 5950, 5934, 5947: zu Recht keine, weil Statusanzeige und Browser-Ergänzung für den Betreiber.
- 5864, 5822, 5820: zu Recht keine, weil Werkzeug und Test.
- übrige 68 (Tests, Doku, Regeln, Werkzeuge, Umbau 5826): zu Recht keine. Nach Titel und Dateiliste gesichtet, nicht jeder Diff gelesen. Keiner ändert `web/src/`, `shared/` oder `data/`, außer `data/detektiv-bekannt.json` (5825, 5863, 5931, Werkzeugliste) und einem Kommentar in `shared/schnellmessung-regeln.ts` (5894).

## Befunde

- Beide Vorrat-Einträge warten auf eine Wirkung, die nach mehreren Läufen nicht da ist. Bei Eyeshield 21 nannte PR 5838 33 Sendungen mit neuer Nummer; im Bestand ist keine angekommen. Ob das an der Sammler-Rücknahme liegt oder am Code, habe ich nicht untersucht.
- `sinbad-film-2-deutscher-titel` nennt den Titel verkürzt. Wörtlich hat er 11 Wörter und passt weder in den Text (8) noch in den Untertitel (10). Der Titel-Check lief hier nur mit Gegenproben.
- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo, gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.

## Geprüft

Neun `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn.
