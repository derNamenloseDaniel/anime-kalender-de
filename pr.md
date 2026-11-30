<!-- titel: estimated durch Beobachtung am Starttag ablösen (Fool Night) -->
<!-- zweig: fix/estimated-abloesen-3011 -->
Auftrag Issue 5497. Ein abgeleiteter Starttag (`schedule.estimated`, z. B. Meldetag einer Anime2You-Sammelmeldung) verliert sein ≈, sobald der Anbieter am Starttag oder davor eine Folge zeigte. Fool Night (Netflix, 26.11.2026) trägt damit kein „Termin abgeleitet“ mehr.

Geänderte Dateien:
- `shared/vermutung-beleg.ts`: neu `urteilStarttag` (Urteil `bleibt`/`belegt`), `loeseStarttagVermutungen` (nimmt `estimated` weg, nur `batch` und `movie`); der Wächter `vermutungenMitBeleg` zählt den Marker mit (`starttag`).
- `pipeline/check-vermutung-beleg.ts`: Zusicherungen samt Gegenproben (später gemessen, ohne Beobachtung, Wochenserie).
- `pipeline/bau/10-termine.ts`: ruft die Ablösung nach `loeseFolgenzahlAnnahmen` auf, ergänzt die Wächter-Logzeile.
- `docs/wissen/projektregeln-im-detail.md`: Inventur der Vermutungsmarker nachgeführt.
- `data/patchnotes/vorrat/belegte-starttage-ohne-ungefaehr-zeichen.yaml`: Patch-Notes-Entwurf („Belegte Starttage verlieren das ≈“), er wartet auf Merge und Bestandsbau.

Patch Notes: vertagt – die Wirkung (Fool Night ohne ≈) entsteht erst mit dem Bestandsbau nach dem Merge; Entwurf liegt im Vorrat.

Zwei Commits: erst Funktionen, Test und Wächter (ohne Wirkung im Bau), dann die Verdrahtung (die einzige Verhaltensänderung). Kein Umbau. `public/data/*` ist nicht angefasst: der Bestandsbau erzeugt es neu (hier fehlt `data/cache`).
