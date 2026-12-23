## Seiten-Detektiv: Regeln aus Daniels Meldungen, DD-44 bis DD-47 (23.12.2026)

Auftrag: Issue 7764, Abschnitt 22. Grundlagen: [seiten-detektiv.md](seiten-detektiv.md), vorige Regeln: [seiten-detektiv-rundgang.md](seiten-detektiv-rundgang.md).

Regeln: `tools/daten-detektiv/regeln-seite-meldungen.ts`; der Antwortkasten kommt aus `tools/daten-detektiv/seite-kasten.ts`; Test `tools/daten-detektiv-regeln-meldungen.test.ts`; Mutanten `tools/mutationen/detektiv-meldungen.json`.

**Stand 23.12.2026 (Funde / geprüft), daneben derselbe Bestand mit der Oberfläche vor dem jeweiligen Fix:**

- **DD-44** Karte in „Verpasst?“ gegen den Kasten im Panel: 0 / 201. Vor PR 7802: 14 / 201, alle laufende Staffeln (Black Clover Staffel 2 „von 13“ bei 7 erschienenen).
- **DD-45** Derselbe Anbieter in mehreren Pillen unter „Abo“ oder „Kauf / Leihe“ (seit 23.12. auch zwei seiner Knöpfe zur selben Seite, 0 Titel; TMDB-Übersichten zählen nicht): 2 / 850 Bereichen mit mindestens zwei Pillen. Vor PR 7812: 44 / 866.
- **DD-46** Kalenderknopf an einem Weg, an dem nichts aussteht: 0 / 22 Knöpfen an Wegen. Vor PR 7812: 3 / 25 (Berserk zweimal unter „Kauf / Leihe“, Peter Pan im Prime-Abo).
- **DD-47** „Gesehen bis“ fehlt, endet vor der höchsten deutschen Folge oder geht über die Gesamtzahl: 1 / 2.856 verfügbaren Titeln. Vor PR 7804: 2.621 / 2.856 (Bright: Samurai Soul), nur 235 hatten das Feld.

**Die drei offenen Funde sind echt** (hier nicht behoben):

- DD-45: „Aura: Koga Maryuin’s Last War“ zeigt zweimal „freenet meinVOD“ (zwei Shop-Adressen), „Der Junge und das Biest“ zeigt „Prime Video“ und „Amazon Prime“. Ursache: `streamWegPillen` (`web/src/components/detail/wege-zeilen.tsx`) gibt einem Bezugsweg nur dann einen `anbieter` mit, wenn sein Name „Amazon Prime (Kanal)“ lautet; ohne ihn fasst `jeAnbieterEine` die Pillen nicht zusammen. Auftrag: PR 7833.
- DD-47: Shin-chan (966) hat einen deutschen Kauf-Weg bei Prime, aber weder Gesamtzahl noch Folgenbereich am Weg. `verfuegbareFolgen` liefert 0, das Feld fehlt. Beheben lässt sich das nur mit einer belegten Folgenzahl (`data/erneut-melden.yaml` führt den Weg schon als nachzuprüfen).

**Bauweise:** Gelesen wird das gerenderte HTML: `VerpasstKarte`, `Fortschritt` und der Kasten mit der Verdrahtung des Panels (`usePanelAntwort`, `AntwortBereich`; Bereich über `data-bereich`, eine Rasterzelle je Anbieter, Knöpfe je Seite über `data-seite`). Der Kasten wird nur gerendert, wo er etwas entscheiden kann, je Titel einmal. Baut jemand die Oberfläche um, wird der Test rot, nicht die Regel still. Der Test spielt den alten Fehler ein und hängt an keinem offenen Fund: Wer einen Fund behebt, muss ihn nicht anfassen (so war DD-38 rot geworden, PR 7816).

**Grenzen:**

- DD-45 erkennt den Anbieter am Zeichen, ohne Zeichen am Namen. Unter „Weitere Anbieter“ (Sprache offen) stehen am selben Tag elf weitere Titel mit doppeltem Zeichen, acht davon mit Prime Video. Dieser Bereich zählt nicht, denn „Paramount+“ und „Paramount+ über Apple TV“ tragen dort dasselbe Zeichen und sind zwei Wege.
- DD-46 fragt `termineDesWegs`, welche Termine zu einem Weg gehören. Einen Fehler in dieser Funktion selbst sieht die Regel nicht, den fängt `pipeline/check-pille-je-anbieter.ts`.
- DD-47: Ein Häkchen gilt als „ganz gesehen“. „Tatsuki Fujimoto 17-26“ (Film, acht Teile bei Prime) lässt sich darum nur ganz abhaken; so ist es in PR 7804 gewollt. 36 abgebrochene Synchros ohne bekannte Zahl und ohne Weg haben kein Feld und zählen nicht.
- Cartoons (`cartoons.json`) sind wie bei den anderen Panel-Regeln nicht dabei.
- Laufzeit des Seiten-Detektivs: rund 4,7 s auf 7,4 s, einmal am Tag.
