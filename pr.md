<!-- titel: Patch Notes 02.12.: Texte (Einträge vom 01.12.) -->
<!-- zweig: patchnotes/2026-12-01 -->
Täglicher Lauf des Patch-Notes-Autors für den 01.12.2026. Geprüft gegen main und live (beide Bestand 01.12. 22:26 UTC, Bundle `index-BMl5b9f7.js`), Vergleichsbasis Bestand vom 30.11. 23:56 UTC (`4c9411dfb`). Stempel 2026-11-30 → 2026-12-01. Nicht mergen, die Hauptsitzung prüft.

## Geänderte Einträge (vorher → nachher)

- `data/patchnotes/joyn-folgen-laufen-aus.yaml`: „Joyn zeigt, welche Folgen bald verschwinden“ → „Bei Joyn steht, welche Folgen bald verschwinden“ (die Seite zeigt es, nicht Joyn); neu `highlight: true`, einziger Höhepunkt des Tages. Untertitel und Link gleich. Live: Zeile `data-joyn-ablauf` im Bundle, Yaiba: Samurai Legend Folge 1 endet am 04.12.
- `data/patchnotes/laufzeit-fuer-drei-titel-ergaenzt.yaml`: „Laufzeit für drei Titel ergänzt“ / „Girls und Panzer, Devils’ Crest, Tokyo Revengers“ → „Laufzeit steht jetzt bei drei weiteren Titeln“ / „Etwa Devils’ Crest: 24 Minuten je Folge“. Die alten Namen waren gekürzt (gemeint: Tokyo Revengers: War of the Three Titans; der dritte Titel 202390 hat nur einen Romaji-Namen). Gemessen: 202390 leer → 55, 203275 leer → 24, 178083 leer → 24.
- `data/patchnotes/geschaetzter-starttag-zeigt-ungefaehrzeichen.yaml`: Untertitel „Titelansicht und Kalenderkarte, etwa bei Banana Fish“ → „Im Detail-Panel und auf der Kalenderkarte, etwa Banana Fish“ (Wortlaut der Seite). Text gleich.
- `data/patchnotes/prinzessin-mononoke-4k-mit-amazon-seite.yaml`: Kategorie bugfix → feature (neuer Direktlink, kein Fehler), Text gleich.
- `data/patchnotes/abo-einstellungen-farben-einheitlich.yaml`: bündelt drei Farb-Einträge desselben Tages. Vorher „Abo-Einstellungen in beiden Themen einheitlicher“ / „Gewählter Rhythmus deutlicher erkennbar“ → „Newsletter, Abo-Einstellungen und Push-Test in einheitlichen Farben“ / „Gewählter Rhythmus deutlicher, Push-Test-Knopf jetzt orange“.
- `data/patchnotes/newsletter-farben-einheitlicher.yaml`: gelöscht („Newsletter-Formular in einheitlichen Farben“ / „Auswahl und Texte passen zu allen Seiten“), steht im Bündel.
- `data/patchnotes/push-test-farben-einheitlich.yaml`: gelöscht („Push-Test in den Farben der App“ / „Der Knopf ist jetzt orange, in hellem und dunklem Modus“), steht im Bündel.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-11-30 → 2026-12-01.

Unverändert nach Prüfung: `aniverse-staffel-zaehlt-zwoelf-folgen` (Prime-Termin 12 Folgen), `katalogaufnahmen-im-angebot-ab-statt-premiere` (fünf Termine tragen „im Angebot ab“, vorher keiner), `blade-fernsehfilm-kein-folgentermin` (RTL-Termin vom 07.11. ist weg), `prime-ohne-doppelten-mx-player-link` (Links „Amazon Mx Player“ 12 → 0), `erstveroeffentlichung-bei-eigenen-diensten` (Fool Night trägt die Marke), dazu die vier Einträge aus dem Lauf von gestern.

## Neue Einträge

- `data/patchnotes/deutsche-folgentitel-fuer-zwei-weitere-serien.yaml` (feature, zu PR 5562): „Deutsche Folgentitel für zwei weitere Serien“ / „Etwa Regina Regenbogen, alle 13 Folgen“. Beide Folgenlisten sind neu und live: Regina Regenbogen 13 von 13, Yosuga no Sora: In Solitude Where We Are Least Alone 12 von 12. „Zwei“ ist der Zuwachs des Tages.
- `data/patchnotes/banner-sonic-x-cats-eye-staffel-2.yaml` (aus dem Vorrat, zu PR 5575): „Hintergrundbild für zwei weitere Folgestaffeln“ / vorher „Sonic X Staffel 2 und Cat's Eye Staffel 2“ → „Sonic X: The Metarex Saga und Cat's Eye Season 2“ (Anzeigenamen), Kategorie bugfix → feature. Probe erfüllt: Mängelart `banner` 0 offen, 129610 und 146310 tragen ein Hintergrundbild (vorher keins).
- `data/patchnotes/fish-man-island-saga-stream-angebot.yaml` (aus dem Vorrat, zu PR 5506): vorher „One Piece Log: Fish-Man Island Saga: Stream-Angebot geklärt“ / „Ebenso Baby Sharks große Show! und zwei weitere“ → „Vier Titel ohne Stream-Angabe jetzt geklärt“ / „Drei mit Anbieter-Link, etwa Baby Sharks große Show!“. Einzeln gezählt: One Piece Log: Fish-Man Island Saga nennt den Grund (im Stream ohne deutschen Ton, vorher offen); Baby Sharks große Show! (Paramount+), Cardcaptor Sakura: Clear Card Arc (Crunchyroll) und Stilles Wasser (Apple TV) tragen Anbieter-Links, vorher keine. Der Text sagt nichts über deutschen Ton, die Links tragen keine Sprachangabe.

Die drei neuen Dateien tragen kein `datum`, ihr Tag wird der Merge-Tag (wie im Lauf von gestern, wegen der Grenze von 30 Tagen in `check-patchnotes`).

## Vorrat 4 → 2

- gelöscht, weil freigegeben: `data/patchnotes/vorrat/banner-sonic-x-cats-eye-staffel-2.yaml`, `data/patchnotes/vorrat/fish-man-island-saga-stream-angebot.yaml`.
- bleiben: `hintergrundbild-ohne-japanische-schrift` (Zahl der ersetzten Hintergrundbilder aus dem Bauprotokoll fehlt hier), `favoriten-gleichen-sich-zwischen-geraeten-ab` (kein Gerätepaar gemessen).

## Merges des Tages ohne Eintrag (68 PRs gesichtet)

- 5562: ergänzt (siehe oben).
- 5575: Vorrat freigegeben (siehe oben).
- 5548: Eintrag war da (`blade-fernsehfilm-kein-folgentermin`), obwohl der PR-Text das Gegenteil sagt.
- 5547, 5540: zu Recht ohne Eintrag, Mängel-Register und Sammler-Meldung, nichts Sichtbares.
- 5541, 5572, 5641, 5628: zu Recht ohne Eintrag, Doku und CI.
- 5549, 5552, 5558, 5559, 5564, 5569, 5571, 5574, 5583, 5584: zu Recht ohne Eintrag, Umbau von Tests und Erweiterung.
- 5554 bis 5556, 5560, 5561, 5563, 5565 bis 5567, 5570, 5573, 5576, 5579 bis 5581, 5585 bis 5590, 5594, 5595, 5597, 5599 bis 5605, 5607, 5608, 5610, 5611: zu Recht ohne Eintrag, Farbklassen auf Tokens; die PR-Texte nennen Verschiebungen um wenige Farbstufen, nicht einzeln nachgemessen. Die drei sichtbaren Fälle (5550, 5553, 5598) stehen im Bündel.

## Befunde

- PR 5638 nennt „2 → 17 Erstausgaben“. In `public/data/releases.json` tragen 3 Termine `erstausgabe` (vorher 2): Fool Night kam dazu. Der Eintrag nennt nur Fool Night und stimmt; die 17 habe ich im Bestand nicht gefunden.
- Der Skill `menschlich-schreiben` liegt nicht im Repo (`.claude/skills/menschlich-schreiben/` fehlt), gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.

## Geprüft

Acht `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0. `check:vor-commit` fährt die PR-Kette.
