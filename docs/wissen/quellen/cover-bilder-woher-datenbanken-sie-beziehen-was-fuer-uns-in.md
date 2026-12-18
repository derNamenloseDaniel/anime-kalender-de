## Cover-Bilder: woher Datenbanken sie beziehen, was für uns in Frage kommt (04.10.2026)

Frage von Daniel: Sind die Cover bei AniList nur URL-Verweise, und gibt es öffentliche, verlässliche Bildquellen, die wir kostenlos nutzen können?

**Stand bei uns:** Ja, nur Verweise. `titles.json` führt je Titel `coverImage` als Pfad hinter `s4.anilist.co/file/anilistcdn/media/anime/cover/`; der Browser lädt das Bild
von AniLists Server (Hotlink). Wir speichern kein Bild. 2.785 von 2.785 Bestandstiteln haben ein AniList-Cover. In `data/anisearch.json` (3.195 Einträge) und
`data/tmdb-titles.json` (2.784) steht **kein** Cover-Feld — für beide müsste der Abruf erweitert werden, bevor man messen kann, wie viele Titel dort ein Bild haben.

**Gelesen (Suchtreffer, nicht die Seiten selbst — AniList liefert dem Abruf 403):**
- AniList-Nutzungsbedingungen: kostenlos für nicht-kommerzielle Nutzung, kommerziell nur bis zu einer Umsatzgrenze (150 $ im Monat), danach Lizenz; Massenabruf ist
  untersagt; ein konkurrierender Dienst derselben Art (Anime-/Manga-Listen, Tracker) ist untersagt — auch für Mediendaten. Eine eigene Regel zu Hotlinking der
  Cover-URLs fand die Suche nicht. Das ist ein Grund mehr, die Abhängigkeit zu lösen (Daniels Ziel), aber kein Verbot unserer heutigen Verweise.
- TMDB (`api-terms-of-use`, gelesen): kostenlos nur für begrenzte private Nutzung, kommerziell nur mit Vertrag; Attribution mit Logo und dem Satz „uses TMDB and the TMDB APIs
  but is not endorsed" ist Pflicht; gecachte Informationen höchstens sechs Monate; zum Hotlinken von Postern (`image.tmdb.org`) steht nichts ausdrücklich, Bildhosting für
  Werbebanner ist verboten. Poster sind Serien-/Filmposter, keine Anime-Cover; Abdeckung unbekannt.
- Kitsu (`media.kitsu.app`), MyAnimeList (`cdn.myanimelist.net`, über das inoffizielle Jikan), AniDB (`cdn.anidb.net`, strenge Hotlink-Regeln aus dem Gedächtnis, nicht
  geprüft) hosten eigene Uploads; **zu keiner dieser Quellen haben wir Nutzungsbedingungen für Bilder gelesen.**
- Mediacenter (Plex, Jellyfin, Sonarr) beziehen Poster überwiegend von TMDB, TheTVDB und fanart.tv; aniSearch führt eigene Cover (Nutzungsbedingungen für Bilder: unbekannt,
  in der Mail an `api@anisearch.com` offen).

**Einschätzung:** Es gibt keine frei nutzbare Quelle, die wir bedenkenlos gegen AniList tauschen könnten; die meisten Datenbanken hosten Bilder, die Nutzer oder Verlage
liefern, auf eigenes Risiko. Eigenes Hosten (Kopie auf unserem Server) wäre ein Lizenzfall, kein technischer.
**Vorschlag, stufenweise:** (1) AniList-Verweise behalten, solange AniList Quelle ist; (2) bei aniSearch nachfragen, ob ihre Cover verlinkt werden dürfen (in die offene Mail
an `api@anisearch.com`), und messen, wie viele Titel ein aniSearch-Cover haben; (3) TMDB-Poster als Rückfall mit der geforderten Attribution im Fuß, falls die Lizenzfrage
(kommerziell?) geklärt ist — unser Angebot ist werbefrei, ob es „kommerziell" im Sinne von TMDB ist, muss vorher stehen; (4) ohne Bild: ein Platzhalter mit Titel.

### aniSearch-Cover gemessen (04.10.2026, Archiv `data/anisearch-raw`, 3.195 Seiten)

- **3.195 von 3.195** archivierten Seiten nennen ein Cover (`<img id="details-cover">`), **3.163 (99 %)** davon als `https://cdn.anisearch.de/images/anime/cover/<aniSearch-ID/1000 abgerundet>/<ID>_600.webp` — die
  Adresse lässt sich aus der Kennung bilden, gespeichert werden müsste nichts. Die übrigen **32 (1 %)** tragen den gemeinsamen Platzhalter `…/cover/ecchi.v1_600.webp` (aniSearch verbirgt dort das Bild).
- **Größen:** `_300.webp` 43 KB, `_400.webp` 72 KB, `_600.webp` 136 KB antworten mit 200; `_100`, `_150`, `_200` und `_1000` mit **HTTP 423** (gesperrt). Für Kacheln taugt `_300`.
- **Der Bild-Server antwortet ohne Referer-Prüfung** (200 mit leerem, fremdem und eigenem Referer; `Cache-Control: public, max-age=31536000`). Das beantwortet die technische Frage, nicht die
  Rechtefrage: Die Nutzungsbedingungen für Bilder kennen wir nicht — die Frage steht in der Mail an `api@anisearch.com`.
- **Folge:** Sobald aniSearch zustimmt (oder schweigt und wir das Risiko bewusst tragen), lässt sich das Cover pro Titel aus `ak` → aniSearch-Kennung bilden und AniList als Bildquelle abschalten.
  1 % bekommt den eigenen Platzhalter statt `ecchi.v1`.
