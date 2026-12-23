## Seiten-Detektiv: Regeln aus Daniels Meldungen, DD-44 bis DD-46 (23.12.2026)

Auftrag: Issue 7764, Abschnitt 22. Grundlagen: [seiten-detektiv.md](seiten-detektiv.md), vorige Regeln: [seiten-detektiv-rundgang.md](seiten-detektiv-rundgang.md).

Regeln: `tools/daten-detektiv/regeln-seite-meldungen.ts`; der Antwortkasten kommt aus `tools/daten-detektiv/seite-kasten.ts`; Test `tools/daten-detektiv-regeln-meldungen.test.ts`; Mutanten `tools/mutationen/detektiv-meldungen.json`.

**Stand 23.12.2026 (Funde / geprüft), daneben derselbe Bestand mit der Oberfläche vor dem jeweiligen Fix:**

- **DD-44** Karte in „Verpasst?“ gegen den Kasten im Panel: 0 / 201. Vor PR 7802: 14 / 201, alle laufende Staffeln (Black Clover Staffel 2 „von 13“ bei 7 erschienenen).
- **DD-45** Derselbe Anbieter in mehreren Pillen unter „Abo“ oder „Kauf / Leihe“: 2 / 850 Bereichen mit mindestens zwei Pillen. Vor PR 7812: 44 / 866.
- **DD-46** Kalenderknopf an einem Weg, an dem nichts aussteht: 0 / 22 Knöpfen an Wegen. Vor PR 7812: 3 / 25 (Berserk zweimal unter „Kauf / Leihe“, Peter Pan im Prime-Abo).

**Die zwei offenen Funde von DD-45 sind echt** (hier nicht behoben): „Aura: Koga Maryuin’s Last War“ zeigt zweimal „freenet meinVOD“ (zwei Shop-Adressen), „Der Junge und das Biest“ zeigt „Prime Video“ und „Amazon Prime“. Ursache: `streamWegPillen` (`web/src/components/detail/wege-zeilen.tsx`) gibt einem Bezugsweg nur dann einen `anbieter` mit, wenn sein Name „Amazon Prime (Kanal)“ lautet; ohne ihn fasst `jeAnbieterEine` die Pillen nicht zusammen. Beim zweiten Titel verlieren zwei Prime-Kanäle (RTL+ Max, Mubi) dazu ihren Namen, weil `gruppiereKaufwege` sie zu „Amazon Prime“ zusammenzieht.

**Bauweise:** `seite-kasten.ts` rendert den Kasten mit der Verdrahtung des Panels (`usePanelAntwort`, `AntwortBereich`) und liest das HTML: Bereich (`data-bereich`), Rasterzelle je Anbieter, Optionen (`data-option`), Link, Kalenderknopf. Gerendert werden nur Titel mit mindestens zwei Angaben (DD-45) oder einem ausstehenden Termin (DD-46), je Titel einmal. Baut jemand den Kasten um, wird der Test rot, nicht die Regel still. Der Test spielt den alten Fehler ein und hängt an keinem offenen Fund: Wer DD-45 behebt, muss den Test nicht anfassen (so war DD-38 rot geworden, PR 7816).

**Grenzen:**
- DD-45 erkennt den Anbieter am Zeichen, ohne Zeichen am Namen. Unter „Weitere Anbieter“ (Sprache offen) stehen am selben Tag elf weitere Titel mit doppeltem Zeichen, acht davon mit Prime Video. Dieser Bereich zählt nicht, denn „Paramount+“ und „Paramount+ über Apple TV“ tragen dort dasselbe Zeichen und sind zwei Wege.
- DD-46 fragt `termineDesWegs`, welche Termine zu einem Weg gehören. Einen Fehler in dieser Funktion selbst sieht die Regel nicht, den fängt `pipeline/check-pille-je-anbieter.ts`.
- Cartoons (`cartoons.json`) sind wie bei den anderen Panel-Regeln nicht dabei; am 23.12.2026 gab es dort keinen Fund zu DD-45.
- Laufzeit des Seiten-Detektivs: 4,5 s auf 6,4 s (rund 1.300 gerenderte Kästen), einmal am Tag.
