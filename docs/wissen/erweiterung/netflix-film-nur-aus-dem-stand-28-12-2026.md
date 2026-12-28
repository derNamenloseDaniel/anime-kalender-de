## Netflix: Film, den nur der Stand des Workers kennt (28.12.2026)

Anlass: Drachenzähmen leicht gemacht (70109893) „wartet auf die Folgenliste“, Knopf „Keine Folgenliste — nichts zu prüfen“. Das Paket war älter als der Bestand; `akNetflixStandEinarbeiten` ergänzte den Titel fest mit `film: false`, der Durchgang wartete 20 s und stellte ihn einen Tag zurück.

**Angabe im Stand:** `tools/pruefstand.mjs` schreibt je Netflix-Ziel `film: true/false` (Film = genau eine Staffel mit `film`). Der Worker reicht Ziele unverändert durch, er braucht dafür keine Auslieferung. Fehlt die Angabe, steht im Eintrag `null`: weder Film noch Serie.

**Titelart (`akNetflixTitelArt`, `netflix-titelfenster.js`):** `film`, `serie` oder `offen`. Bei `null` entscheidet nur ein sicheres Fenster: im Kopf folgt auf das Jahr die Laufzeit („2024 / 24 Min.“, Bericht vom 18.11.2026), keine Folge auf der Seite. Einen Typ liefert der Leser auf der Titelseite nicht. Die Form „1 Std. 38 Min.“ und englische Laufzeiten sind nicht aus einem Bericht belegt; Englisch wird nicht erkannt, der Titel bleibt dann `offen` (Grund „Film oder Serie unklar in 20 s“).

**„Erinnern“:** `keineFolgeVorhanden()` liest das Titelfenster (`[role="dialog"]` mit Text), und dort nur die erste Handlung vor „Ähnliche Titel“. Vorher zählte der ganze Seitentext: Ein „Erinnern“ der Startseite dahinter lud einen abrufbaren Film neu und meldete ihn danach als Abgang. Ohne Fensterinhalt gilt weiter der Seitentext.

**Disney+ und Prime:** keine Wirkung, nicht geändert. Disney+ liest `film` der Liste nur in `akDisneyFehlendeStaffeln`, und Staffel 1 kommt dort nie in Frage; den Film erkennt `sammleFilm` an der Seite. Die Prime-Liste führt kein `film`, dort entscheidet `istFilmSeite()`.

Tests: `extension/netflix-titelfenster.test.cjs`, `tools/netflix-stand-film.test.mjs`; Mutanten `tools/mutationen/netflix-film-erkennen.json`.
