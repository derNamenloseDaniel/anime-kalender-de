## 4. Zählregeln (Messskript nicht im Repo)

Stand 11.12.2026: Das Messskript der Inventur liegt weiterhin nicht im Repo. Die Zählregeln der laufenden Mängelzählung stehen je Art in `pipeline/lib/maengel-regeln.ts` (Tabelle `REGELN`, Zeile 183); `tools/streaming-weg-zaehlen.mjs` zählt „kein Streaming-Weg“ weiter.

Alles aus `public/data/*.json` mit Datum 16.11.2026; `T` = `titles.json`, `R` = `releases.json`, `E` = `events.json`, `F` = `folgen/<id>.json`, `S` = `synopses/*.json` (nach Kennung), `V` = `voices/<id>.json`, `L` = `data/link-check.json`.

- **Cover/Banner/titleDe/Wertung/Studio/Genre/Schlagworte/Laufzeit/Jahr/native:** Feld in `T` fehlt oder ist leer.
- **Handlung de / gar keine:** `S[id].de` bzw. `de` und `en` leer oder Eintrag fehlt.
- **Folgentitel:** Serie = Format TV/ONA/OVA/TV_SHORT mit `episodes` ≥ 2 (1.768); „keine Datei" = kein `F[id]`; „unvollständig" = weniger nichtleere `f[i][1]` als `episodes`.
- **Folgenzahl:** `episodes` fehlt/0.
- **FSK:** `fsk` fehlt; „nur Anbieter" = `fskQuelle` gesetzt (auch `termin`).
- **Sprecher:** `V[id].roles` leer.
- **Weg:** „weder" = `streams` leer und `watchLinks` leer; „kein Streaming-Weg" = `streams` leer und kein `watchLinks` mit `kind: stream` (`tools/streaming-weg-zaehlen.mjs`).
- **Termin fehlt trotz laufender Serie:** Format TV/ONA, mindestens ein Stream mit `dub: true`, `jpEnd` leer oder ≥ heute, kein Event ab heute.
- **Uhrzeit künftig:** Event ab heute, Typ weekly/batch, Plattform ≠ tv, ohne `time`.
- **Schwach (Sprachurteil):** `streams` nicht leer und kein Stream mit `dub` gesetzt; low/normal = `dubConfidence`; `einzelquelle`, `dubAbgeleitet`, `fskQuelle` als Feldvorkommen.
- **Termine geschätzt / Folgenzahl angenommen:** Events mit `estimated` bzw. `episodeCountAssumed` (Titel = verschiedene `titleId`); Vergangenheit = Datum < heute.
- **Release nur eine Quelle / ohne `quellen`:** `len(sources)==1` bzw. Feld `quellen` fehlt; Beleg-Alter = jüngstes `quellen[].gesehenAm` vor mehr als 90 Tagen; Handbelege = `checkedAt` in `dub-confirmed.yaml`.
- **Adresse nie geprüft / 404:** Stream-URL nicht in `L` bzw. `L[url].status` 404/410.
- **erschienen ohne Weg:** Release (Streamingplattform) mit `firstEpisodeDate` ≤ heute, Titel hat keinen Stream derselben Plattform.
- **Release-Folgenzahl > Titel / Liste länger:** `schedule.episodeCount` (nicht Disc) bzw. `len(F.f)` größer `episodes`.
- **Folgentitel dreifach:** ein Titel kommt ≥ 3-mal in `F.f` vor (leere Strings eingeschlossen).
- **`dubRanges` zu groß:** `to` > `episodes`, Stream ohne `teilBereich` und `sharedWith`.
- **Adresse bei mehreren Titeln:** gleiche Stream-URL bei verschiedenen Titeln, ohne `sharedWith`.
- **Gleiches Cover:** gleiche `coverImage` bei Titeln mit verschiedener `franchiseId`; `jpEnd` < `jpYear` nach Jahr.
