## TMDB-API-Bedingungen: Zwischenspeicher höchstens 6 Monate, keine Derivate (12.10.2026)

**Quelle.** `https://www.themoviedb.org/api-terms-of-use` (identisch mit `/documentation/api/terms-of-use`). Die Seite selbst liegt hinter einer Cloudflare-Abfrage (Abruf per `fetch` am 12.10.2026: 403, „Just a moment…"); gelesen ist die Archivfassung von web.archive.org vom **17.09.2026**, die Seite trägt „This Agreement was last updated on: October 20, 2023." Wortlaut aus Abschnitt 1.C „Restrictions" („In addition, You must not:"):

> Cache, for longer than 6 months, any information obtained through or from TMDB …
>
> Make derivatives of the TMDB APIs or TMDB Content.

Dazu für uns wichtig (sinngemäß, 1.C): kein Verkauf, keine Unterlizenz und keine Einnahmen aus TMDB-Inhalten ohne schriftlichen Vertrag; keine Nutzung in einer ML/KI-Anwendung, auch nicht zum Training. Abschnitt 3 verlangt das TMDB-Logo und einen Hinweissatz, dass die Seite TMDB nutzt, aber nicht von TMDB unterstützt oder zertifiziert ist.

**Was wir von TMDB speichern, und wie alt es werden darf (Bestand 12.10.2026).**

| Datei | Inhalt | Abrufdatum | Erneuerung | Alter |
|---|---|---|---|---|
| `data/tmdb-titles.json` (2.997) | Zuordnung, deutsche Handlung (`overviewDe`, 1.922), Name, FSK, Anbieter | `fetchedAt` | nach 60 Tagen (Fehltreffer nach 7) | höchstens 51 Tage |
| `data/tmdb-folgen.json` (875) | Folgentitel, Daten | `geholtAm` | nach 30 Tagen | höchstens 45 Tage |
| `data/cartoons.json` (921) | Beschreibung, Anbieter, Bilder | `geholtAm` | nach 21 Tagen, nur für Kennungen, die `discover` noch liefert | höchstens 30 Tage |
| `data/cartoon-folgen.json` (150) | Folgentitel | `geholtAm` | nach 30 Tagen | heute geholt |
| `data/tmdb-kino.json` | Kinostarts als Vorschläge | `geholtAm` | jeder Lauf überschreibt | heute |
| `data/tmdb-poster.json` (3.885, davon 2.341 mit Plakat), `data/tmdb-banner.json` (2.094, davon 2.028 mit Bild) | Bildpfad, Breite, Höhe (auch `null` = „keins") | `inhaltAm` (seit 13.10.2026, siehe unten) | fehlende Einträge und Einträge über 150 Tage; `--alle` holt alle | höchstens 6 Tage (seit 07.10. bzw. 11.10.2026) |
| `data/tmdb-katalog-zuordnung.json`, `data/tmdb-poster-grund.json`, `data/tmdb-von-hand.yaml` | unser Urteil (Kennung, Stufe, Grund) | – | von Hand/Prüfung | eigene Zuordnung |
| `data/tmdb.json` (239, davon 143 mit FSK/Anbietern; Altbestand aus `fetch.ts`) | FSK, Anbieter je Produkt | `inhaltAm` (seit 13.10.2026) | nach 150 Tagen (`fetch.ts`, Schritt 4) | höchstens 67 Tage (frühester Eintrag 07.08.2026) |

`public/data/synopses/*.json` trägt `overviewDe` unverändert mit Quelle `themoviedb.org` und wird aus `tmdb-titles.json` neu gebaut (`bau/13-2-auslieferung.ts`, einziger Leser); es altert also nicht schneller als der Bestand.

**Befund: eine Lücke im Ablauf von `tmdb-titles.json`.** Ein Fehltreffer mit vorhandener Kennung (`miss && vorher.tmdbId`) schrieb nur `fetchedAt` neu und ließ Handlung und Anbieter stehen: der Inhalt wirkte frisch, war es nicht. Bei dauerhaftem Fehltreffer hätte er die 6 Monate überschritten, ohne dass ein Datum es verrät. **Jetzt:** `inhaltAm` hält fest, wann der Inhalt zuletzt von TMDB kam; `lib/tmdb-ablauf.ts` streicht am Ende jedes Laufs Handlung, Name, FSK, Anbieter und Anbieterseite jedes Eintrags, dessen Inhalt älter als **150 Tage** ist (Frist 180, die 30 Tage sind Reserve für einen ausgefallenen Wochenlauf). Die Zuordnung (`tmdbId`, `kind`, `jahr`) bleibt: sie ist unser Urteil, welches Werk gemeint ist, und hängt an JustWatch, Trailern und Folgenlisten. `check:logic` hält das fest (`check-tmdb-ablauf.ts`), `check:bestand-liste` meldet jeden Eintrag mit Abrufdatum über 180 Tagen (`check-tmdb-ablauf-bestand.ts`).
