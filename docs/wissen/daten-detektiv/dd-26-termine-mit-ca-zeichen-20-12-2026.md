## DD-26: Termine der nächsten 14 Tage mit „≈“ (20.12.2026)

Anlass: Daniel, 20.12.2026 („es steht noch bei vielen ein ca zeichen … die infos existieren“). Messung am selben Tag: 68 von 194 Terminen im Fenster ±14 Tage trugen „≈“ (55 `episodeCountAssumed`, davon 30 beim Fernsehen ohne Anzeige; 23 `estimated` ohne Uhrzeit).

- **Regel:** `terminMitCa` in `tools/daten-detektiv/regeln-termine.ts`, Messung `pipeline/lib/ca-termine.ts` (`caTermine`). Fenster heute bis heute + 14 Tage. Je Release und Art ein Fund (`<Slug>#zahl`, `<Slug>#tag`) mit Ursache: aniSearch vorläufig, zwölf angenommen, von Hand angenommen; Tag fortgeschrieben oder aus Meldetag abgeleitet; dazu „belegt bis Folge N am D“.
- **Fernsehen** zählt nur beim Tag: `Marken.tsx` zeigt dort keine Gesamtzahl.
- **Weiche Regel** (`WEICHE_REGELN`): die Wochenwache wird bei neuen Schlüsseln rot und arbeitet sie ab. Sicherheit 0,5 (keine Handstichprobe).
- **Abarbeiten** in der Reihenfolge von `synchro-belegen`: Anbieter (Crunchyroll-Staffel im Katalog, Netflix-Titelseite „N Folgen“, Prime-Seite), dann AniList (`episodes`, Status), aniSearch. Crunchyroll führt bei laufenden Serien nur die gesendeten Folgen: das ist eine Untergrenze, keine Gesamtzahl. Netflix listet je Staffel höchstens zehn Folgen.
- **Test:** `tools/ca-termine.test.mjs`, Mutanten `tools/mutationen/ca-termine.json` (15 von 15 rot).
