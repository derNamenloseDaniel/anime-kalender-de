## Handbeleg „Folge 1–N“ gegen eine jüngere Messung (24.12.2026, Overgeared)

Anlass: Overgeared stand im Panel auf „1 von 12“, der Kalender zeigte Folge 1–12. Der Handbeleg vom 07.10. nennt Folge 1–1 (Stand des Prüftags), der Crunchyroll-Katalog führte am 13.12. alle zwölf deutsch. Der Bau las den Handbeleg als Obergrenze (`uebernehmeBeleg`, `pipeline/bau/09-2-linkpruefung.ts`).

Regel (`hebeHandbelegeAufMessung`, `pipeline/bau/09-7-handbeleg-gegen-messung.ts`): Eine jüngere Messung im deutschen Crunchyroll-Katalog hebt die Bereiche des Handbelegs je Folge an. `belegtBis` trägt dann den Tag der Messung.

- **Nur ein gemessenes Ja zählt.** Folgen, die der Katalog nicht deutsch führt, behalten das Urteil des Handbelegs, auch ein Nein.
- **Genau diese Staffel:** genau ein deutscher Block passt (Name oder „Staffel N“ = Nummer in der Reihe), die Zählung beginnt bei 1 und endet spätestens bei der Folgenzahl. Durchlaufende Zählung (The 100 Girlfriends) fällt so heraus.
- **ADN hebt nicht:** Am 03.12.2026 trugen 509 alte ADN-Folgen auf einen Schlag `vde`, darunter 402 von One Piece, die im Abzug vom 30.11. nur `vostde` hatten (`data/adn-vde-historie.json`, Commits a73ae4253 und 5c8343661). Solange das ungeklärt ist, zählt `vde` nicht gegen einen Handbeleg.
- **Netflix, Prime, Disney+** messen über die Erweiterung; ihre Meldungen stehen selbst in `data/dub-confirmed.yaml`, dort gewinnt die jüngere (`verschmelze`). Die Rohmeldungen in `data/prime-zugeordnet.json` tragen kein Datum: Bei 22 Titeln nennt eine davon mehr deutsche Folgen als ein Handbeleg, ob sie jünger ist, sagt die Datei nicht.

Gezählt am 24.12.2026: 2 Titel (212888 Overgeared 1 → 12, 198113 Kill Blue 8 → 12).

Offen: Ein Handbeleg nur mit Ja („1–1“) an einer laufenden Staffel kommt nicht von selbst auf die Prüfliste, weil `laufendeSynchro` (`tools/verdacht.mjs`) am Ende ein Nein verlangt. Am 24.12.2026 fünf Titel über `tools/erneut-melden.mjs` eingetragen; Tougen Anki (ADN) nicht, für ADN gibt es dort keine Liste.

Prüfung: `pipeline/check-handbeleg-gegen-messung.ts`, Mutanten: `tools/mutationen/handbeleg-gegen-messung.json`.
