<!-- titel: Banana Fish (Netflix) als unsicherer Termin, Fool Night ohne ≈ am belegten Starttag -->
<!-- zweig: fix/kalender-daten-3011 -->

Auftrag: Issue 5496.

## Geänderte Dateien

- `data/curated/streaming-nachtrag-2026.yaml`: zwei neue Netflix-Einträge.
  - `banana-fish-netflix` (AniList 100388): 10.12.2026, `estimated: true`, 24 Folgen mit `episodeCountAssumed`, `sprache: offen` (deutsche Tonspur nur als Hinweis von Nudlaug, kein Synchro-Beleg). Quellen: beide Nudlaug-Artikel.
  - `fool-night-netflix` (AniList 213457): 26.11.2026 ohne `estimated`, 12 Folgen. Quellen: Anime2You 1043399 und die Sammelmeldung 1076269 (schaltet die automatische Übernahme `auto-10021751-netflix` ab, `handTitelJeArtikel` in `pipeline/lib/meldungen.ts`).
- `data/patchnotes/banana-fish-netflix-start-vorgemerkt.yaml`: Patch-Notes-Eintrag (Nutzen: Banana Fish vorgemerkt, Fool Night ohne Schätzung).
- `data/katalog-release-von-hand.yaml`: Handbeleg von `auto-10021751-netflix` auf `fool-night-netflix` umgezogen, damit `katalog` nicht auf ≈ zurückfällt.

`data/dub-confirmed.yaml` bleibt unverändert: Das Nein zu Banana Fish (21.10., toter Verweis) wirkt nur auf Netflix-Wege aus sicheren Terminen (`istSichererTermin`); der unsichere Termin bleibt sichtbar. Details im Bericht.

Nicht gebaut: der Code-Fix für die Klasse in `shared/vermutung-beleg.ts` (eigener Auftrag).


Nicht gemessen: voller Datenbau (siehe Bericht, AniList in der Cloud-Umgebung nicht erreichbar).
