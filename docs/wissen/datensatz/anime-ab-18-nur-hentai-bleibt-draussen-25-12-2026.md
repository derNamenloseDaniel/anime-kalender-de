## Anime ab 18: nur Hentai bleibt draußen (25.12.2026, F194)

**Entscheidung (Daniel).** Draußen bleibt nur, was aniSearch oder AniList als Hentai führt. „Keine Jugendfreigabe" (aniSearch) und
`isAdult` (AniList) sperren allein nicht; widersprechen sich die Quellen, bleibt der Titel draußen. Regel: `pipeline/lib/hentai.ts`,
Gründe je Kennung in `data/anisearch-eintraege-ausgelassen.json`.

**Zwei Türen.** Dieselben Anime stehen bei AniList und aniSearch, verbunden war bisher keiner: Ein AniList-Titel ab 18 bekommt seine
aniSearch-Seite über die MAL-Kennung (`pipeline/bau/ab18.ts`), sonst stünde er zweimal da.

**Bilder.** Kein Merkmal trennt Nacktheit (aniSearch `nsfw` 16 an züchtigen wie freizügigen Covern). Ab 18 gibt es Cover und Banner erst
nach Ansehen: `data/cover-ab18-geprueft.yaml`. Ein neuer Titel dieser Art erscheint sofort, aber mit Platzhalter.

**Messen.** `tools/bau-vergleich.mjs` sieht die AniList-Seite nicht (Ersatz-Cache mit `isAdult: false`): Für Änderungen daran die echten
AniList-Medien ab 18 in den Ersatz-Cache legen.
