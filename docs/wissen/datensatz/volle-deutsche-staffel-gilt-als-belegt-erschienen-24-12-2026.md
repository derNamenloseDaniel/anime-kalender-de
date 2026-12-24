## Volle deutsche Staffel gilt als belegt erschienen (24.12.2026, Thunder 3)

- **Fehler:** Thunder 3 (207254, Netflix) trug an den Folgen 7 bis 12 „≈“, obwohl die Messung vom 17.11.2026 alle zwölf Folgen deutsch fand.
- **Ursache:** Sind alle Folgen der Seite deutsch, schreibt die Erweiterung kein `dubRanges`, nur die Notiz „Folgen 1–12 mit deutschem Ton“. `setzeBelegtBis` (`pipeline/bau/09-7-abschluss.ts`) las nur Bereiche.
- **Jetzt:** Trägt der Weg keine Bereiche, zählt die Notiz des Belegs (`gemesseneBereiche`). Eigene Bereiche des Weges gehen vor.
- **Unverändert:** Vor der frühesten beobachteten Folge bleibt „≈“ stehen, dort sind die Tage zurückgerechnet (`check-beleg-bis-anker.ts`).
- **Wirkung am 24.12.:** 7 Wochenserien mit `belegtBis`, sechs Termine verlieren „≈“ (alle Thunder 3); die sechs ADN-Staffeln hatten schon gemessene Tage.
- **Prüfung:** `pipeline/check-handbeleg-gegen-messung.ts`, Mutanten in `tools/mutationen/belegt-bis-volles-ja.json`.
