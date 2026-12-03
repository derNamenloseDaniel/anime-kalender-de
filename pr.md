<!-- titel: Patch Notes 04.12.: Texte (Einträge vom 03.12.) -->
<!-- zweig: patchnotes/2026-12-03 -->
Täglicher Lauf des Patch-Notes-Autors für den 03.12.2026. Geprüft gegen main (Bestand 03.12. 22:28 UTC) und live (Bestand 03.12. 22:13 UTC, Bundle `index-BvJJjhCn.js`). Stempel 2026-12-02 → 2026-12-03. Nicht mergen, die Hauptsitzung prüft.

**Vorab: Die Seite steht seit 22:22 UTC still.** „Deploy auf GitHub Pages“ ist auf main zweimal rot (Läufe 47217290946 und 47219983788, Job `pruefen`: `tools/ladeausfall.test.mjs` rot). Der Fix liegt als PR 5820 offen. Folge für diesen PR: Der Reiter-Umbau aus PR 5812 ist auf main, aber noch nicht live (siehe unten); er kommt mit demselben Deploy wie dieser Text.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/bereiche-als-farbige-kaesten.yaml`: „Bereiche der Anbieter als farbige Kästen mit Reiter“ / „Kostenlos, Abo, Kauf und TV auf einen Blick, kompakter“ → „Im Detail-Panel sofort sehen, was Geld kostet“ / „Kauf/Leihe trägt eine Münze, jeder Bereich einen farbigen Kasten“, neu `highlight: true` (einziger Höhepunkt des Tages). Nimmt den Eintrag zu PR 5796 mit auf, beide beschreiben dieselbe Stelle unter „Auf Deutsch verfügbar“. „Reiter“ ist ein Wort aus dem Code. Live: Münze und Farben stehen im Bundle `DetailPanel-Dv-Rk84W.js`; der Kasten mit dem Label oben links (PR 5812) noch nicht, live ist die runde Plakette aus PR 5796.
- `data/patchnotes/bereiche-mit-zeichen-deutsch-abzeichen-hinweis.yaml`: gelöscht, weil gebündelt. Vorher „Auf einen Blick sehen, wo Anschauen Geld kostet“ / „Münze an Kauf/Leihe; „✓ Deutsch“ erklärt sich per Tipp“. Die erste Hälfte steht jetzt im Eintrag oben, die zweite im Eintrag unten.
- `data/patchnotes/beleg-art-am-deutsch-abzeichen.yaml`: „„✓ Deutsch“ zeigt, wodurch es belegt ist“ / „Handbeleg, Katalog, Anbieterseite oder Datenbank, mit Datum“ → „„✓ Deutsch“ sagt jetzt, woher wir es wissen“ / „Antippen zeigt Quelle und Stand, etwa den Crunchyroll-Katalog“. „Handbeleg“ ist ein Wort aus dem Code; der Untertitel sagt jetzt, wie man den Hinweis öffnet. Live: 2052 von 2500 Anbieter-Wegen in `titles.json` tragen `dubBeleg` (main gleich), die Hinweistexte stehen im Live-Bundle („Deutscher Ton im Katalog von Crunchyroll, Stand …“).
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-02 → 2026-12-03.

Unverändert nach Prüfung: `reihe-zeigt-teile-mit-synchro-zuerst` (Sortierung steht im Live-Bundle), `appraisal-staffel-3-prime-link` (185756 trägt live die Prime-Adresse `…/detail/B0HJ82WR5Z`), dazu `sprecher-nebenrollen-von-anisearch` aus dem Lauf von gestern.

## Neue Einträge aus dem Vorrat (6 → 1)

Jede Probe aus `wartetAuf` gerechnet am Bestand vor den Merges (Commit bd7b134f9, 03.12. 00:18 UTC), an main und an live. Die Dateien tragen kein `datum`, ihr Tag wird der Merge-Tag.

- `data/patchnotes/clannad-staffeln-richtig-zugeordnet.yaml` (PR 5768): vorher „Clannad: Staffeln beim ADN-Angebot richtig zugeordnet“ / „Auch bei Serien mit knapp abweichender Folgenzahl“ → „Clannad: ADN-Link führt zur richtigen Staffel“ / „Clannad und Clannad: After Story waren vertauscht“. Probe: `…/655?s=2` stand bei Clannad, jetzt bei Clannad: After Story (`s=1` bei Clannad); main und live gleich.
- `data/patchnotes/film-meldung-ohne-zahl-zugeordnet.yaml` (PR 5770): vorher „Blu-ray-Meldungen zu Filmen landen beim Film“ / „Zum Beispiel bei „Die letzte Blüte““ → „Die letzte Blüte: Blu-ray-Termin 28.01.2027 im Kalender“ / „Blu-ray-Meldungen zu Filmen landen jetzt beim Film“. Probe: 177686 hatte keinen Release, jetzt `auto-177686-disc` mit 2027-01-28 und der Disc-Meldung als Quelle; main und live gleich.
- `data/patchnotes/filme-ohne-fremden-serientrailer.yaml` (PR 5766): Text unverändert („Filme zeigen keinen fremden Serientrailer mehr“ / „Auch Gintama ohne den Realfilm-Trailer“). Probe: Titel mit Trailer `VZnUZ5GYk2w` oder `JyHJyAVwA4M` 17 → 0; main und live gleich.
- `data/patchnotes/kopfzeile-springt-nicht-mehr.yaml` (PR 5771): Text unverändert („Kopfzeile springt beim Laden nicht mehr“ / „„Im Angebot seit“ steht bei 13 Titeln sofort da“). Probe: Kerntitel mit anderem `angebotSeit` als in `titles.json` 13 → 0; main und live gleich. „13“ ist die Zahl der betroffenen Titel.
- `data/patchnotes/hintergrundbild-ohne-japanische-schrift.yaml` (wartete seit 26.11.): Untertitel „Folgestaffeln, OVAs und Filme zeigen das Bild ihrer Serie“ → „464 Titel zeigen stattdessen das Bild ihrer Serie“, Text gleich. Probe: `node tools/maengel.mjs` zeigt `bild-fremdsprachig` 337 offen (Schwelle unter 509). Die Zahl aus dem Bauprotokoll ist über `gh api …/actions/jobs/<id>/logs` auch in der Cloud lesbar: „AniList-Banner durch das TMDB-Banner der Reihe ersetzt: 464 Titel“, im Bau von 22:13 UTC (live) und von 22:28 UTC (main). „464“ ist der Bestand. Welche Formate dahinterstehen, ist nicht gezählt, darum „Titel“.
- gelöscht, weil freigegeben: die fünf gleichnamigen Dateien unter `data/patchnotes/vorrat/`.
- bleibt: `deutsche-sprachausgabe-erkannt` (PR 5772). Probe nicht erfüllt: In `data/proposals/anime2you.json` tragen von drei Meldungen mit „deutscher Sprachausgabe/Vertonung“ zwei weiter `unklar`, wie am Morgen. Die fünf Meldungen vom 01.12. sind hier nicht einzeln zugeordnet.

## Merges des Tages ohne Eintrag (30 PRs gesichtet)

- 5766, 5768, 5770, 5771: Vorrat freigegeben (siehe oben). 5772: Vorrat bleibt.
- 5782: zu Recht keine. Sichtbar ist ein Termin: Afro Samurai + Afro Samurai Resurrection wandert von 05.03.2027 auf 07.05.2027 (main und live). Einzelner Titel, nicht laufend, und der PR nennt die Produktgleichheit eine Annahme; ein Eintrag gäbe ihr mehr Gewicht, als der Beleg trägt.
- 5813: zu Recht keine, weil die Selbstheilung nur im Fehlerfall greift. Ihr Test ist der, der den Deploy gerade rot macht.
- 5814: zu Recht keine, weil Auslieferung und Service Worker, im Normalbetrieb nichts sichtbar.
- 5764, 5779, 5781: zu Recht keine, weil Bau-Warnung, Wächter und Mängel-Register.
- 5790: zu Recht keine, weil nur die Browser-Ergänzung für den Betreiber.
- 5741, 5769, 5774, 5778, 5780, 5787, 5788, 5789, 5793, 5799, 5805, 5811: zu Recht keine, weil Regeln, Agenten-Dateien, Werkzeug.
- 5745: Patch-Notes-Pflege selbst.
- 5767, 5796, 5798, 5802, 5812: bringen ihren Eintrag mit.

## Befunde

- `appraisal-staffel-3-prime-link` nennt „Appraisal Aristocrat Staffel 3“. Der Titel heißt auf der Seite „As a Reincarnated Aristocrat, I’ll Use My Appraisal Skill to Rise in the World: Staffel 3“ (16 Wörter) und passt wörtlich weder in den Text (8) noch in den Untertitel (10). Nicht geändert; der Titel-Check lief hier nur mit Gegenproben.
- Das Wort „geprüft“ ist in Patch Notes gesperrt (`VERBOTENE_WOERTER`, „prüf“). Der Hinweis am „✓ Deutsch“ heißt auf der Seite aber „Von Hand geprüft“ und lässt sich darum nicht zitieren.
- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo, gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.
- Der Skill `patchnotes-autor` sagt beim Vorrat, das Bauprotokoll liege in der Cloud nicht vor. Es ist über die Job-Logs lesbar (siehe oben); der Satz im Lauf vom 02.12. stimmt so nicht mehr.

## Geprüft

Acht `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` fährt die PR-Kette. Solange main rot ist (PR 5820), kann auch dieser PR rot sein.
