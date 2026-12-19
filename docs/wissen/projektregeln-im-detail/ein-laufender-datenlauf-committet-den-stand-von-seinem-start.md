## Ein laufender Datenlauf committet den Stand von seinem Start

**Überholt seit 05.10.2026:** `commit-data.sh` rettet nur noch die **eigenen** Änderungen (`tools/quellen-aufsetzen.sh`), die Sammler liefern per Pull Request, und die Wache hält nur noch Commits an, solange ein direkt schreibender Lauf (Bestandsbau) läuft. Die Chronik unten bleibt als Anlass stehen; die geltende Regel steht in `CLAUDE.md` und in `docs/wissen/betrieb.md` („Datenläufe neu geschnitten").

Am 29.08.2026 wurden 19 berichtigte Handbelege wieder falsch — keine Stunde,
nachdem sie behoben waren. Die Ursache steht in `tools/commit-data.sh`, und sie
ist kein Fehler, sondern eine Abwägung, die man kennen muss:

Hat sich der Fernstand während des Laufs bewegt, rettet das Skript die
**Quellen** aus seinem Arbeitsverzeichnis, setzt hart auf `origin/main` zurück
und spielt sie wieder ein. Für geholte Daten ist das richtig — sonst wäre eine
Stunde Abrufarbeit weg. Für eine Datei, an der **zwischenzeitlich jemand
anderes gearbeitet hat**, bedeutet es: Die ältere Fassung gewinnt.

Betroffen ist alles unter `QUELLEN` (Stand 12.12.2026 steht die Liste in `tools/quellen-liste.sh`, `commit-data.sh` liest sie dort), allen voran
`data/dub-confirmed.yaml` — ausgerechnet die Datei mit den 2.947 von Hand
geprüften Angaben.

**Praktische Folge:** Eine Korrektur an einer Quelldatei, während ein Datenlauf
läuft, ist nicht sicher. Entweder man wartet ihn ab (`gh run list`), oder man
prüft nach seinem Ende nach, ob die Korrektur noch steht. Ein roter
`check:logic` ist dabei der Freund: Er hat genau diesen Fall gemeldet, zwanzig
Minuten nachdem er eingetreten war.

**Zweiter Fall, 16.09.2026, und er traf eine Datei, die ich lokal neu erzeugt hatte.**
`data/disc-ausgaben.json` bekam um 15:21 Uhr neue Felder (Format, Art); ein Nachhol-Lauf,
der um 15:19 Uhr gestartet war, committete um 16:07 Uhr seinen alten Stand darüber. Der
Bau danach fand keine Felder, die Disc-Pillen blieben aus — bemerkt erst bei der
Live-Prüfung. **Vor dem Commit einer Datei aus `QUELLEN` wird `gh run list` gefragt**, ob
ein Datenlauf läuft; wenn ja, wird nach seinem Ende nachgesehen, ob die eigene Fassung
noch steht.

**Dritter Fall, 16.09.2026 abends — und diesmal stand der laufende Bau in der Ausgabe
direkt über dem Commit.** `bestand-bauen` (in_progress) committete danach seinen Stand von
`data/verweise-von-hand.yaml` und nahm den Daima-YouTube-Verweis wieder heraus;
`dub-confirmed.yaml` im selben Commit überlebte. Nachsehen allein hat also nicht getragen.
**Läuft ein Datenlauf oder Bau, wird eine Datei aus `QUELLEN` nicht committet, sondern
gewartet** — im Hintergrund, bis er fertig ist.

**Seit dem 18.09.2026 hält das eine Maschine fest** (dritter Fall, Rückfall-Register):
`tools/quellen-commit-wache.sh` hängt als pre-commit-Hook im lokalen Repo (einrichten mit
`bash tools/quellen-commit-wache.sh --einrichten`) und hält jeden Commit an, der eine Datei aus
`QUELLEN` enthält, solange ein Lauf außer Deploy, Aussehen und Claude läuft.
**Seit dem 11.10.2026 nur noch für Commits auf `main` und nur, solange der Bestandsbau läuft** (der einzige Lauf, der direkt auf `main` schreibt; Branch-Commits und PR-Läufe sperren nichts mehr — am 10.10. hielt die Wache einen Branch-Commit 42 Minuten an).
