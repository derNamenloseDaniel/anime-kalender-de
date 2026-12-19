## 8. Vorläufiger Plan (nach Token-Antwort anzupassen)

**Phase 0 — jetzt, ohne aniSearch (kleine, klare Schritte):**
1. Bauprüfung schärfen (`pruefung.ts` + Zusicherungen in `check:logic`): eindeutige Release-Slugs, Titel vorhanden (`titleId < 0` nicht mehr überspringen), eindeutige Folgennummer je Release,
   Datum monoton in der Folgennummer, `meta`-Zahlen = Dateien, Termine ohne Release. Vorlage: `tools/daten-befund.mjs`.
2. Termine reparieren: Hana-Kimi S2, Polar Opposites S2 (Folge 8 dreimal), Pokémon Reisen TOGGO plus (doppelter Slug), Lycoris Recoil (Folge 6), Crunchyroll Anime Awards (kein Titel).
3. Kleinigkeiten mit Messlatte: Cartoons mit Zukunftsjahr/negativer ID-Gruppe, Disc-Suchadressen beschriften oder auflösen, News-Datum aus dem Release ableiten, `localStorage`-Absicherung in `App.tsx:76,106`, Touch-Ziele 44 px.
**Phase 1 — nach Token (Test eine Stunde):** `/associated` und `/{id}/full` für Cat's Eye, Die kleinen Angler, Yu-Gi-Oh! Season 0 ansehen; prüfen, ob sich alles ableiten lässt, was wir heute aus AniList und HTML nehmen.
**Phase 2 — Brücke und Synchro-Angabe:** Brücke über `/associated` (MAL), Regel für Mehrfachzuordnung, Pilot Cat's Eye (inkl. Staffel 2), Zählwort an Belegklassen binden, MyDubList herabstufen/streichen, Triage der 115 abschließen.
**Phase 3 — Umstieg in Stufen** mit Gleichheitsbeweis (`bau-vergleich.mjs`): Metadaten (Genres, Tags, Cover, Score), Sprecher (`/characters`), Schlüsselwechsel (Adressen, Favoriten-Migration in Browser und D1, ICS, Push), Bilder selbst hosten.
**Phase 4 — Betrieb:** Sicherheit (getrennte Tokens, Header, Hosting), Ladelast-Wächter (< 300 KB), `events.json` teilen, Datenschutz und Lizenzen (nach rechtlicher Prüfung), Doku-Zahlen generieren statt schreiben.
