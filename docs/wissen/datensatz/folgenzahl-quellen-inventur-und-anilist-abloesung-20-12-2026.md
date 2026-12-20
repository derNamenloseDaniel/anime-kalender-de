## Folgenzahl: Quellen-Inventur und AniList-Ablösung (20.12.2026)

Anlass: Daniel, 20.12.2026 („es steht noch bei vielen ein ca zeichen“). PR 7613 (Daten) belegte fünf Titel, dieser Schritt hält es dauerhaft.

**Wo im Repo schon eine belegte Gesamtzahl steht** (Reihenfolge `synchro-belegen`):
1. **Anbieter selbst:** Crunchyroll-Katalog (`data/crunchyroll-dub.json`, `staffeln[].folgen`) ist bei **laufenden** Serien nur die Zahl der bereits gesendeten Folgen (Untergrenze), bei beendeter Staffel die Gesamtzahl (Aoashi S2: 12 Folgen, 9 deutsch). Netflix-Titelseite: „N Folgen“ bei abgeschlossener Staffel (Banana Fish 24), je Staffel höchstens zehn gelistete Folgen. Prime nennt keine Zahl.
2. **AniList** `Title.episodes` mit `jpStatus`: gilt, wenn gesetzt; wurde beim Ergänzen schon so genutzt, aber nur wo der Eintrag **keine** Zahl trug.
3. **aniSearch** (`anisearchEpisodes`), mit `estimated` = vorläufig.
4. TMDB-Folgenliste: Community, kein Beleg.

**Lücke:** Ein Handeintrag mit `episodeCountAssumed` wurde nie abgelöst, auch wenn AniList die Zahl später führte (Tank Chair, Blue Box S2, Ranma ½ S3).

**Schritt:** `hebeFolgenzahlDurchAnilistAuf` (`pipeline/lib/folgenzahl-anilist.ts`, aufgerufen in `bau/09-synchro.ts` nach `hebeFolgenzahlAnnahmeAuf`) nimmt `episodeCountAssumed` weg, wenn `Title.episodes` genau die letzte Folge des Releases ist (erste Folge + Zahl − 1) und `jpYear` höchstens ein Jahr vom Start abweicht. Weicht die Zahl ab, bleibt „≈“. Test `tools/folgenzahl-anilist.test.mjs`, Mutanten `tools/mutationen/folgenzahl-anilist.json`.

**Nicht gelöst:** Laufende Serien ohne Zahl bei AniList (Devils' Crest, PSYREN, Rayearth, Vermilion Mask) bleiben „≈“; DD-26 (`daten-detektiv/dd-26-…`) meldet sie, bis eine Quelle die Zahl nennt.
