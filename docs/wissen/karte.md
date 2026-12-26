# Karte der Anwendung — wo was liegt und wie man gezielt ändert

Stand 02.10.2026, aus Code, Datensatz und Live-Seite gelesen (Zahlen gemessen, nicht aus der Doku übernommen).
**Wann lesen:** vor jeder Änderung, bei der unklar ist, *wo* sie hingehört. Die übrigen Dateien in `docs/wissen/` sind
Chronik („warum so"); große sind aufgeteilt (`docs/wissen/<datei>/`, nur den Teil lesen). [Befunde](befund-2026-10-02.md), [Bewertung](architektur-bewertung.md).

## 1. Was das Produkt ist (ein Absatz)

Statische React-Seite (Vite, Tailwind 4, Hash-Router) über einem Datensatz aus JSON-Dateien. Der Datensatz wird von einer
Pipeline (`tsx`-Skripte, GitHub Actions) aus ~15 Quellen gebaut und mit ins Repo committet; ein Deploy-Workflow stellt
`dist/` auf GitHub Pages (`anime-kalender.de`). Beweglich sind nur ein Cloudflare Worker (+ D1-Datenbank: Newsletter,
Push, Favoriten-Abgleich, Prüfungen der Browser-Erweiterung, Laufstatus) und eine Chrome-Erweiterung, mit der Daniel
Tonspuren bei Netflix/Prime/Disney+ von Hand meldet. Umfang (02.10.2026): 2.783 Anime + 917 westliche Serien,
722 Releases, 3.059 Termine, 15.147 Titel „ohne Synchro" (nachladbar), 358 News-Tage.

## 2. Datenfluss

```
Quellen ──fetch-*/scrape-* (Actions, Cron)──► data/*.json, data/cache (Rohdaten, Gedächtnis, Belege)
Handarbeit ─► data/curated/*.yaml · data/dub-confirmed.yaml (Handbelege, 2,4 MB) · verweise-von-hand.yaml · ankuendigungen.yaml …
Erweiterung ─► Worker /pruefung (D1) ─► Wache/Briefkasten ─► Daniel ─► dub-confirmed.yaml
        │
        ▼  pipeline/build.ts  (Phasen pipeline/bau/NN-*.ts, Helfer pipeline/lib/)
public/data/*.json  (titles-core, titles, releases, events, news, franchises, cartoons, ohne-synchro,
                     synopses/N, disc/N, voices/<id>, feeds/*.ics, meta.json …)  ── wird mit committet
        ▼  vite build + pipeline/build-share-pages.ts  ──► dist/  ──► GitHub Pages
```

Reihenfolge im Bau (`pipeline/bau/phasenfolge.ts`, Bilanz je Phase in `phasen-bilanz.ts`: leere Phase bricht ab): 01 Quellen laden → 02 Titel → 03 Reihen → 04 CR-Sendeplätze → 05 Releases →
06 CR-Simuldubs → 07 ADN → 08 News/TV → 09 Synchro je Plattform (`09-1…09-7`, die größte Phase) → 10 Termine ausrollen →
11 Wege abschließen (`11-1…11-9`) → 12 Meta → 13 Schreiben (`13-1…13-15`) → 14 ICS. Am Ende prüft
`pipeline/lib/pruefung.ts` den erzeugten Datensatz (siehe Befund B-07: lückenhaft).

## 3. Verzeichnisse

| Pfad | Inhalt | Umfang 18.12.2026 |
|---|---|---|
| `shared/` | Typen und reine Logik für Pipeline, Web **und** Worker (`types.ts`, `logic.ts`, `time.ts`, `titles.ts`, `kostenlos.ts`, `tv-signale.ts` …). Keine Node-/DOM-APIs | 110 Dateien, 10,4 k Zeilen |
| `pipeline/` | Bau (`build.ts`, `bau/`), Abrufer (`fetch-*.ts`, `scrape-*.ts`), Prüfungen (`check-*.ts`), Helfer (`lib/`) | 2.319 Dateien, 251 k Zeilen |
| `web/src/` | React-App: `App.tsx`, `components/` (Kalender in `kalender/`, Panel in `detail/`), `lib/` | 436 Dateien, 36,9 k Zeilen |
| `worker/` | Cloudflare Worker `src/index.ts` (Routen), D1-Migrationen, Mail, Push, Beleg-Ablage (R2) | 106 Dateien, 11,1 k Zeilen |
| `extension/` | Chrome-Erweiterung (Manifest v3), `amazon.js` 7,8 k, `melder.js` 5,4 k Zeilen | 241 Dateien, 61,4 k Zeilen |
| `tools/` | Prüf-/Messskripte, Umbauhelfer (`bau-vergleich.mjs`, `reihen-vergleich.mjs`, `modul-umzug.mjs`, `erweiterung-leser.mjs`; `wissen-pfade.mjs` prüft Pfade/Links in `docs/wissen/`, `docs/konzept/` und Wurzel-`.md`; Gate in `check:logic`, Ratsche `tools/wissen-pfade-grenze.json`) | 1.463 Dateien, 177 k Zeilen (getrackte .ts/.mjs/.js) |
| `data/` | Rohdaten, Gedächtnis, Handbelege (18.12.2026: 36.935 getrackte Dateien, 19,9 MB) — nie ausgeliefert | |
| `public/` | Ausgeliefertes: `data/`, `og/` (Link-Bilder), Icons, `sw.js`, `404.html` | 107 MB getrackt, 6.780 Dateien |
| `docs/` | `wissen/*` (Chronik je Thema, 39 .md, 20 k Zeilen, 18.12.2026), `recherche-*`, `messung-*`, `archiv/` | |
| `daniel-zum-abarbeiten/` | Maschinell erzeugte Arbeitslisten für Daniel (Wache, Prüflisten) | 190 Dateien |
| `.github/workflows/` | 44 Workflows, 7,96 k Zeilen YAML | |

Wurzel-Altlasten (`*.log`, `dist/`, `.wrangler/`): gitignoriert, Befund B-20. `weiche-vercel/` ist getrackt und lebt (Crunchyroll-Weiche, `quellen.md`).

## 4. Datenmodell in fünf Sätzen

1. **Title** = ein AniList-Eintrag (`id` = AniList-ID; westliche Serien haben **negative** IDs = −TMDB-ID).
2. **Release** = eine deutsche Veröffentlichung eines Titels bei einem Anbieter (`platform`, `releaseType` weekly/batch/movie/disc,
   `schedule`, `sources`, `quellen`). Pflicht: mindestens eine Quelle.
3. **ReleaseEvent** = ein ausgerollter Tag eines Releases (`expandEvents` in `shared/logic.ts` → `events.json`). Ein Wochen-Release
   hat so viele Events wie Folgen; `observed` (gesehene Tage) schlägt jede Rechnung.
4. **StreamLink** an `Title.streams` = ein Weg zum Ansehen mit `dub`, `dubRanges`, `zugang` (abo/kauf/kostenlos);
   `watchLinks` = übrige Wege (Disc-Shops, Maxdome …). Der Beleg dahinter ist ein *Handbeleg* (`data/dub-confirmed.yaml`)
   oder ein *Urteil* (`data/urteile.json`, Konzept `docs/konzept-meldungen-architektur.md`).
5. **Status** (`airing`/`abgeschlossen`/`tba`/`erschienen`/`unbekannt`) wird nie gespeichert, sondern in `shared/logic.ts`
   (`releaseStatus`, `titleStatus`, `istErschienen`, `istAusgeblieben`) aus Daten + Heute berechnet — **jede** Zählung
   „erschienen/nächste Folge" geht über diese Funktionen.

Auslieferungsdateien (`public/data/`), gzip auf der Leitung, gemessen 02.10.2026:

| Datei | roh | gzip | geladen wann |
|---|---|---|---|
| `meta.json` | 9 KB | 3 KB | Start |
| `titles-core.json` (nur Titel mit Release, 509) | 715 KB | 145 KB | Start |
| `releases.json` (722) | 582 KB | 75 KB | Start |
| `events.json` (3.059, davon 93 % vergangen) | 841 KB | 61 KB | Start |
| `index-*.js` / `index-*.css` | 520 / 111 KB | 162 / 25 KB | Start |
| `news.json` | 213 KB | 32 KB | News-Ansicht |
| `titles.json` (2.783) | 3,5 MB | 747 KB | Datenbank |
| `synonyme.json`, `franchises.json`, `cartoons.json` | 0,4–0,8 MB | 140 / 174 / 246 KB | Datenbank / Panel |
| `ohne-synchro.json` (15.147) | 5,5 MB | 1,28 MB | Schalter „ohne Synchro" |
| `synopses/N`, `disc/N` (32 Gruppen, `id % 32`), `voices/<id>` | klein | | Panel |

**Erstaufruf ≈ 236 KB gzip** (Stand 25.10.2026; Seitenansichten lazy: `SeitenAnsichtLazy.tsx`, Schrift E: Systemschrift im Text, Serifen-Stack für Überschriften (`--ak-schrift-text`, `--ak-schrift-titel` in `styles.css`), keine Webschrift: Bündel, CSS, HTML, Wochendaten; Wächter `tools/start-budget.mjs`, Grenze seit 05.11.2026 190 KB (vorher 250; `start-budget.mjs:21`); Wochendaten aus `woche-kacheln.json`). Am 02.10.2026 waren es noch ≈ 470 KB mit den vier vollen Startdateien; Aufschlüsselung in `ARCHITEKTUR.md`.

## 5. Oberfläche (Routen und Komponenten)

Hash-Router (`web/src/lib/router.ts`): `#/woche`, `#/monat`, `#/datenbank`, `#/news`, `#/saison`, `#/abo`, `#/newsletter`, `#/quellen`,
`#/impressum`, `#/datenschutz`, `#/verpasst`, `#/entdecken`; Filter-Pillen als Query (`p`, `anb`, `rt`, `st`, `fsk`, `y`, `g`, `kw`, `x…` = Ausschluss, `q`, `conf`, `d`, `t`, `sort`).
**Die fünf Schnellfilter** (Nur Favoriten, Kostenlos, Nur bestätigte, Disc ausblenden, Nur verfügbar) sind seit 02.10.2026 **Vorlieben in
`localStorage`** (`lib/vorlieben.ts`, Schlüssel `vorlieben.kalender` und `vorlieben.datenbank`; TV ausblenden: `tvAus`); `fav=1`, `frei=1`, `wo=1` werden nur noch gelesen
(einmalige Aktivierung, z. B. Push-Link), nie geschrieben; `sicher=1` liest der Router nicht mehr. Der offene Titel steht **im Pfad**: `/r/<release-slug>/` (vorgerenderte Teilen-Seite mit
OG-Tags, `build-share-pages.ts`) bzw. `/t/<ak>/` (Cartoons: Slug). Alte Adressen `#/agenda|favoriten|wo|empfehlung` leiten um (`ALTE_ANSICHTEN`, `router.ts:62`).

| Soll geändert werden … | … dann hier |
|---|---|
| Wochen-/Monatsraster, Karten | `components/WeekView.tsx`, `MonthView.tsx`, `kalender/PosterKarte.tsx`, `kalender/TvKasten.tsx`, `kalender/Schwebe.tsx`; Cover-Vorschau beim Zeigen auf „Im Handel“/„Im Fernsehen“ (nur Maus, nach 150 ms, Bild erst dann; 14.10.2026): `kalender/HoverCover.tsx`, `lib/hover-cover.ts`, Messung `tools/ansicht-hover-cover.mjs` (in `check:ansichten`) |
| Untere Steuerleiste, Filterfeld | `kalender/KalenderKopf.tsx` (`Steuerleiste`), `FilterBar.tsx`, `kalender/FilterFeld.tsx`; Logik `lib/filters.ts` |
| Filter am Handy (Werkzeugleiste fest am unteren Rand, Navigation oben in der Kopfzeile seit 12.10.2026; Filterfenster öffnet über der Leiste) | `components/filter/` (`Werkzeugleiste`, `FilterPopover`, `filter-suchfeld` (Suchfeld; der Klick-Modus entfiel am 04.11.2026, jeder Tipp schaltet reihum nichts → ausgewählt → ausgeschlossen über `lib/filter-zyklus.ts`); der Fuß steht fest als Flex-Kind, nur der Mittelteil scrollt (12.10.2026), `DbWerkzeug`, `KalenderWerkzeug`, `filter-abschnitte`); Leiste per Portal am `body`; Hooks `lib/use-mobil`, `use-einrollen`, `use-verlauf-eintrag`, `use-visual-viewport`. Schnellfilter als Chips in `components/schnellfilter.tsx` ; Zustand aller Filter-Pillen (Schnellfilter, Chips im Fenster, aktive Filter, Sprecher, DB-Schalter) aus einer Quelle `components/filter/pille-zustand.ts`, Stil V2 (nur der Rand gefärbt, 10.10.2026). Das Fenster füllt die Breite (`inset-x-0`), ein Rahmen. Am Rechner bleibt es bei Dock/Steuerleiste (`KalenderFilter`, `DatenbankBereich`). Gemessen 09.10.2026 bei 393 px: erste Karte DB 141 px, Kalender 278 px, unteres Band 78 px, Überlapp 0 |
| Datenbank-Ansicht, Suche | `DatabaseView.tsx`, `lib/search.ts`, `lib/filter-suche.ts`, `Suchfeld.tsx` |
| Detail-Panel (Kopf, Antwortkasten, Anbieterzeilen, Reihen, Neuigkeiten) | `DetailPanel.tsx` (11.10.2026: 678 Z. nach dem Auslagern von Reihen-, Hinweis- und Hüllen-Code in `detail/reihen-daten.ts`, `reihen-namen.ts`, `kasten-hinweise.ts`, `panel-huellen.tsx`; Limit 80/800, Überlänge nur sinkend per `check:umfang`) + `detail/*` — Kopf Variante B (12.10.2026: Banner 200/240 px, Posterkarte, ✕, Flaggen; ohne Banner unscharfes Cover) `buehne.tsx`, `kopf-bild.tsx`, `flaggen.tsx`, `aktionen.tsx`, `kopf-texte.ts`; Antwort-Logik `detail/antwort-berechnen.ts`, `antwort-regeln.ts`, `antwort-kasten.tsx`; Anbieter als Pillen mit Sprach-Blase (V2 nachgeschärft, 12.10.2026) `pille.tsx` (Pille, Blase „✓ Deutsch“ / „laut JustWatch“ / „Sprache offen“, Legende), `wege-zeilen.tsx` (Stream- und Disc-Zeilen des Kastens); fünf Schriftstufen `text-t1` bis `text-t5` in `styles.css`, `termin-zeile.tsx` (Termine, TV), `legende-zeilen.ts`, `folgen-spanne.ts` („Fg. 1–15“); Wege `detail/pillen.tsx` (Disc, Farben), `wege-sortieren.ts`, `verweise.ts`; Tippziele im Panel sind echte 44-px-Flächen, kein `::after`; Reihe seit 09.10.2026 als Karte unter dem Kasten (seit 20.11.2026 steht die Handlung direkt davor, Ort `detail/unter-der-antwort.tsx`, Wächter `pipeline/check-panel-reihenfolge.ts`), seit 20.10.2026 als Cover-Karussell (`reihen-karte.tsx` Hülle, `reihen-liste.tsx` Gruppen, `reihen-spur.tsx` eine Zeile je Gruppe mit Pfeilen, `reihen-cover.tsx` Karte 120 × 180, `reihen-spur-regeln.ts` Sprungweite/Pfeile/Start, `reihen-teil.ts` Namen und Angaben; Staffelnummer `staffelStaende()` in `shared/titles.ts`; Start nur über `scrollLeft` der Spur — nie `scrollIntoView`, das scrollt das Panel; Klick auf ein Cover setzt das Panel (`data-panel="titel"`) nach oben); leise Überschrift `aufklapp-kopf.tsx` |
| News-Seite | `NewsView.tsx`, `news-belege.tsx`, `lib/news-text.ts`; Daten `pipeline/lib/news.ts` |
| Statische Seiten, Newsletter-Formular, Abo | `StaticViews.tsx` (487 Z., Stand 10.12.2026) |
| Texte (i18n de/en) | `lib/i18n.tsx`, `i18n-kalender.ts`, `i18n-seiten.ts` |
| Favoriten, Push, Newsletter-Abgleich | `lib/favorites.ts`, `push.ts`, `push-nachfuehren.ts`, `newsletterSync.ts` |
| Laden der Daten, Caches | `lib/data.ts`; Service Worker `public/sw.js`; `__DATEI_KENNUNGEN__` (Inhalts-Hash je Datei, `tools/daten-kennungen.ts`) und `__BUILD_ID__` (Ersatz) aus `vite.config.ts` |
| Farben, Schriften | `web/src/styles.css` (`--ak-*`, Tailwind `bg-ak-grund`); Rollen, Zustände, Kontrast, Aufbau und Bedienung (Tippfläche, Schrift, Länge, Ruhe): [design-regeln.md](design-regeln.md) (13.10.2026, Teil 2 16.11.2026); Systemschrift (`@fontsource` nur für die Link-Bilder, `og-schriften.ts`); Farbwahl und Kontrast: Skill `farbdesign`, Langform [farblehre.md](farblehre.md) (14.12.2026) |

Oberflächenregeln, die man kennt, bevor man Text schreibt: keine Information zweimal; `hinweis` (für Besucher; `note` ist intern) vs. `herkunft` (für uns);
„≈" kennzeichnet Geschätztes; Jede neue arbiträre Tailwind-Klasse im gebauten CSS nachprüfen (verschachtelte `calc` fehlen lautlos).

## 6. Pipeline: Abrufer nach Quelle

| Quelle | Skript | Takt (Workflow) | Liefert |
|---|---|---|---|
| Crunchyroll Wochenprogramm (Simulcast-Kalender entfiel 27.10.2026) | `scrape-crunchyroll-woche.ts` | stündlich (`refresh-hourly`, Wecker `shared/weckplan.ts:27`, kein GitHub-Cron) | Termine, Uhrzeit, Folge, Sprache; legt neue Serien in `data/crunchyroll.json` an |
| Crunchyroll Content-API (de-Katalog, braucht 24-h-Zugangspaket aus Deutschland: `tools/cr-zugang-holen.mjs`) | `scrape-crunchyroll-dub.ts`, `fetch-crunchyroll-offene.ts` | stündlich/wöchentlich/Nachholen | Sprachfassung je Block |
| ADN | `fetch-adn.ts` (`--laufend` alle 6 h) | `adn-laufende`, täglich | Datum, Uhrzeit, `vde`/`vostde` |
| AniList | `fetch.ts`, `fetch-anilist-katalog.ts` | täglich | Stammdaten, Reihen |
| aniSearch | `fetch-anisearch*.ts` | täglich/wöchentlich | deutsche Titel/Beschreibung, Ausgaben, Anbieter, Folgen |
| TMDB / JustWatch / MotN | `fetch-tmdb*.ts`, `fetch-justwatch-audio.ts`, `fetch-motn*.ts` | täglich/wöchentlich/monatlich | Anbieter, FSK, Tonspur (Netflix) |
| Anime2You (RSS) | `scrape-anime2you.ts` | täglich | Vorschläge → `data/proposals` |
| Offizielle Websites (News-Listen) | `fetch-offizielle-news.ts` (`data/offizielle-seiten.yaml`) | täglich 13 UTC (`offizielle-news.yml`, `shared/weckplan.ts:46`) | Vorschläge → `data/proposals/offizielle-news.json`, nie ohne Freigabe |
| TV (tv.de, plus.rtl.de), TOGGO, RTL+, Joyn(via JW) | `fetch-tv-programm.ts`, `fetch-toggo.ts`, `check-rtlplus.mjs` | stündlich/täglich | Sendungen, Fenster |
| Kino | `fetch-cinestar.ts`, `fetch-kinoheld.ts`, `fetch-tmdb-kino.ts` | wöchentlich | Kinostarts |
| Wikipedia/ANN/RTL+ Folgenlisten | `fetch-wikipedia-folgen.ts`, `fetch-ann-*.ts` | Wikipedia täglich/ANN wöchentlich | Folgentitel, Sprecher |
| ADN-Katalog als letzte Nummernquelle für TV-Sendungen | `data/adn-catalog.json`, gelesen in `folgenListen` (`pipeline/bau/08-news-tv.ts:129`) | mit dem Bau | nur Folgennummer der Sendung |
| Erweiterung (Netflix/Prime/Disney+) | `extension/*` → Worker → `fetch-pruefungen.ts` | von Hand | Tonspuren je Folge |

Wache/Überwachung: `check-sources.ts` (Frist je Quelle), `delta-wache.yml` (07:20 UTC, Verluste im Bestand),
`d1-verbrauch.yml`, `tools/laeufe-aufraeumen.mjs`, Statusanzeige über den Worker (`/lauf`), `daniel-zum-abarbeiten/00-wache*.md`.
Claude-Läufe in Actions: `claude-verpasst-recherche.yml` (täglich 11 UTC, `shared/weckplan.ts:36`, darf nur drei Felder schreiben),
`claude-reparatur.yml`, `claude-auftrag.yml`, `claude-daten-merge.yml`.

## 7. Worker (`worker/src/index.ts`)

Routen: `/subscribe /confirm /unsubscribe /prefs /favorites /push/*` (öffentlich, Newsletter/Push), `/lauf /pruefung /netzfund /vorfall /beleg`
(Header `X-Lauf-Token` = ein gemeinsames Geheimnis `LAUF_TOKEN`, GET teils auch `?token=`), `/status /ereignisse /verlauf /health` (Statusanzeige per
Durable Object `EREIGNISSE`), `/cr-zugang`, `/land`, `/debug/*` (eigenes `DEBUG_TOKEN`, ebenfalls als Query), `/restore`, `/sync`, `/rhythmus`,
`/feed/favoriten.ics`, `/feed-token`, `/waechter-alarme` (im Code). Cron stündlich (`0 * * * *`: Monitor, Wecker, Push), eigener Digest-Trigger `0 5,6 * * *` (`DIGEST_CRON`) und alle fünf Minuten `*/5 * * * *` (`PUSH_CRON`, `worker/src/push-takt.ts:14`; `worker/wrangler.toml:12`); ob versendet wird, entscheidet die Berliner Ortszeit (`SEND_HOUR_BERLIN=7`).
Bindings: D1 `DB`, R2 `BELEGE` und `STAND`, DO `EREIGNISSE` und `SCHNELLMESSER`. Migrationen in `worker/migrations`; ausliefern **nur** mit
`cd worker && npx wrangler deploy --config wrangler.toml`. Der Worker (`newsletter`) ist von der Wurzel-`wrangler.web.jsonc`
(Website `anime-kalender-web`, nur Assets, seit 17.10.2026; mit `--config` in `npm run preview`/`deploy`) getrennt — zwei Cloudflare-Konfigurationen im selben Repo.

## 8. Rezepte: gezielte Änderungen

| Aufgabe | Vorgehen |
|---|---|
| Neuen Abruf anbinden | Skript in `pipeline/`, Ergebnis nach `data/`, `recordSource()`/`meldeAbbruch()` aufrufen (Pflicht, `check:workflows` prüft), in `tools/quellen-liste.sh` eintragen, Workflow-Schritt in der Gruppe des Takts (`stunde`/`tag`/`woche`/`abruf`), Frist in `check-sources.ts`, Eintrag in `docs/wissen/quellen.md` |
| Falsche Synchro-Angabe an einem Titel | Beleg prüfen (`data/dub-confirmed.yaml`, `urteile.json`, `verweise-von-hand.yaml`), **nicht** in `public/data` editieren (wird überschrieben). Danach `npm run check:handbelege` |
| Termin falsch | Quelle in `data/curated/*.yaml` bzw. `ankuendigungen.yaml` korrigieren; bei Beobachtungen `schedule.observed`; Zusicherung in `pipeline/check-logic.ts` ergänzen |
| Neues Feld am Titel | Typ in `shared/types.ts`; in `13-*` schreiben; der Kern erbt es, Ausnahme (Ladelast) mit Grund in `KERN_LAESST_WEG` |
| Neue Prüfung am Datensatz | `pipeline/lib/pruefung.ts` (läuft im Bau); Gegenprobe außerhalb: `tools/daten-befund.mjs`; gegen Zweitquellen mit Hebel-Sortierung: `npm run detektiv` ([daten-detektiv.md](daten-detektiv.md)) |
| Neue Funktion, die Nutzer merken | **Jeder PR mit sichtbarer Wirkung bringt seine Zeile selbst mit** (sonst steht in der PR-Beschreibung „Patch Notes: keine – <Grund>“, andernfalls ist die PR-Prüfkette rot: `tools/check-patchnotes-pflicht.mjs`, Daniel 10.10.2026). Eine neue Datei `data/patchnotes/<slug>.yaml` je Eintrag (seit 11.10.2026, damit parallele PRs keine gemeinsame Datei ändern; `<slug>` = Stichworte des Textes, klein, mit Bindestrichen; ein Eintrag als Schlüssel-Wert-Paare: `kategorie: feature\|bugfix`, `text` ≤ 8 Wörter und einmalig, optional `highlight` (höchstens 2 je Tag), `untertitel`, `symbol`, `link` als Hash-Adresse; **kein `live`, kein `datum` außer als Nachtrag**): Den Tag setzt der Bau aus dem Commit, der die Datei angelegt hat (`pipeline/lib/patchnotes-datum.ts`, im flachen Deploy-Checkout vertieft er die Historie ohne Blobs, ca. 2 s); `npm run build` schreibt `patchnotes.json` und `meta.patchnotesStand` nach `dist/data/` (`pipeline/patchnotes-ausliefern.ts`), der Eintrag geht also mit dem Deploy live, nicht erst mit dem Bestandsbau. `datum` ist ein Nachtrag fürs Bündeln oder Umbenennen und darf nicht nach dem Anlagetag der Datei liegen (`check:logic` prüft das, 14.10.2026; verlässlich lokal und in der PR-Kette mit voller Historie, im flachen Deploy-Checkout nur, wenn das Vertiefen gelingt). **Der Dateiname ist der Schlüssel fürs Datum:** Einen Text umzuschreiben ändert den Tag nicht; wer die Datei umbenennt oder löscht und neu anlegt, setzt `datum` (in Anführungszeichen) von Hand dazu, sonst gilt der Tag der neuen Datei. Innerhalb von Tag und Art (Highlight, Feature, Bugfix) gilt die Reihenfolge der Dateinamen; der Altbestand trägt dafür eine Nummer (`01-…`) und ein `datum`, er fällt nach 30 Tagen aus der Auslieferung und kann dann gelöscht werden. Scheitert das Vertiefen des flachen Klons, gibt es einen zweiten Versuch; scheitert auch der, bricht der Bau mit „git-Historie nicht lesbar: …“ ab (seit 13.12.2026; vorher bekamen alle Einträge den heutigen Tag und der Bau brach an „63 Highlights“ ab). `public/data/patchnotes.json` (30 Tage) schreibt weiter der Bestandsbau, für `vite dev`. Der Dialog „Neu auf der Webseite“ im News-Bereich lädt sie erst beim Klick (`PatchnotesKnopf.tsx`, `PatchnotesDialog.tsx`); `meta.patchnotesStand` speist den Ungelesen-Punkt. `check:logic` prüft den Ordner (`pipeline/check-patchnotes.ts`). Nicht für Umbauten ohne sichtbare Wirkung (Daniel, 06./09.10.2026). Nur, was ein Besucher sieht und versteht: Debug, Pipeline, Prüfungen, Wachen, Erweiterung, versteckte Einstellungen und Daten-Interna stehen nicht drin; `VERBOTENE_WOERTER` in `shared/patchnotes.ts` macht den Check rot (Daniel, 09.10.2026). Kleine Berichtigungen an einzelnen Titeln tragen `thema` und `titel` statt eines Textes; der Dialog macht je Tag und Thema eine Zeile daraus (26.12.2026, `pipeline/check-patchnotes-themen.ts`) |
| Patch-Notes-Stift im Dialog | **Stempel, nicht Kalendertag (17.10.2026):** `data/patchnotes/_ueberarbeitet-bis.txt` nennt den letzten überarbeiteten Tag; der Bau setzt `entwurf` an jeden späteren Eintrag, der Dialog zeigt den Stift. **Der Überarbeitungs-PR („Patch Notes TT.MM.: Texte“) setzt den Stempel** (Skill `patchnotes-autor`). Tests `pipeline/check-patchnotes-stempel.ts` (Auslieferung), `check-patchnotes-render.ts` (gerenderter Dialog, Folgetag mit fester Uhr) und `check-patchnotes-stempel-regel.ts` (PR-Kette: wer Texte bestehender Einträge umschreibt, hebt den Stempel auf mindestens deren jüngsten Tag, er sinkt nie und wird nicht gelöscht; die Wache `tools/delta-pruefen.mjs` warnt, wenn ein Entwurf älter als 3 Tage ist). Die Tooltip-Konstante heißt weiter `PT.heuteHinweis` (der Skill sucht sie). **In `check:logic` steht kein `git fetch` (17.10.2026, PR 1433):** Parallele Fetches im flachen PR-Checkout scheitern an `.git/shallow.lock`, dann bekämen alle Einträge „heute“. Die Historie holt einmal `tools/check-logic-historie.mjs` vor dem Pool; die Stempel-Regel bricht bei flachem Checkout oder fehlender Basis laut ab, `check-patchnotes-stempel.ts` braucht kein git (Test im flachen Klon mit Sperre: `check-patchnotes-stempel-flach.ts`). Ein Tag, dessen Texte schon passen, braucht einen PR, der nur den Stempel hebt |
| Oberflächentext | `lib/i18n*.ts`; Kurztexte nach Skill `kurze-texte-fuer-nutzer` |
| Große Funktion zerlegen | Skill `zerlegen`, `tools/modul-umzug.mjs`, Gleichheitsbeweis `tools/bau-vergleich.mjs` / `panel-vergleich.mjs` |
| Vor dem Commit | `npm run check:vor-commit`; bei `web/src` zusätzlich `check:ansichten`, `check:panel` |

## 9. Werkzeug-Fallen (Stand 02.10.2026, Windows, nicht nachgeprüft)

- Das Bash-Werkzeug auf Daniels Rechner kennt weder `ls`/`wc`/`tail`/`head`/`cat` (Hook ersetzt sie durch ein fehlendes `rtk`) noch
  `node` im PATH. Funktioniert: `"/c/Program Files/nodejs/node.exe" skript.cjs`, Read/Glob/Grep, `tsx` über
  `node node_modules/tsx/dist/cli.mjs pipeline/x.ts`. PowerShell ist per Regel gesperrt.
- `Glob` über das Repo-Wurzelverzeichnis liefert wegen `worker/node_modules` Müll — immer ein Unterverzeichnis angeben.
- `playwright` liegt in `node_modules`, Chromium unter `%LOCALAPPDATA%\ms-playwright`; gegen die Live-Seite braucht es keinen Server.
- Ein `<a>`/Karte mit mehrfach vorkommendem Text (`text=Hana-Kimi`) trifft erst ein unsichtbares Element — `[aria-label^="Details zu …"]` nehmen.
- Das Beleg-Fenster (Quellen) findet man per `[aria-modal]`, nicht per `role=dialog`: das Detail-Panel trägt dieselbe Rolle (ohne `aria-modal`). Sind Cover-Vergrößerung oder Kino offen, tragen auch sie `aria-modal` — dann zusätzlich `[aria-label^="Quellen:"]` (11.10.2026).

## 10. Wo die Wahrheit steht (Prüfhierarchie)

Handbeleg (`dub-confirmed.yaml`) > Urteil aus Messung (`urteile.json`) > Anbieter-API (CR-Katalog, ADN `vde`) > JustWatch/MotN >
aniSearch („Synchronisiert"-Marke) > Anime2You-Text > Schätzung. Widerspricht eine niedrigere Stufe einer höheren, gewinnt die höhere und
der Widerspruch kommt auf eine Prüfliste (`check:quellen`, `kanal-gegenprobe`, `verdacht.mjs`). Dass diese Rangfolge existiert, steht
nirgends an einer Stelle — dieser Absatz ist die erste Zusammenfassung (aus `quellen.md`, `datensatz.md` und `build.ts` rekonstruiert).

## 11. Install-Angebot (09.10.2026)

Genau eine Stelle oder keine: Kopf-Knopf (Handy, 390–767 px und ab 1280 px, nur wenn der Browser das Angebot macht), sonst Zeile im
Glocken-Menü (direkt, iOS-Anleitung oder Browser-Hinweis); Fuß und Desktop nie. Tabelle: `web/src/lib/install-stellen.ts`,
Zusicherung `pipeline/check-install-stellen.ts` (in `check:logic`), Browser-Lagen `npm run check:install` (nach `build`, ~15 s,
auch in „Aussehen prüfen"). Ein Zustand für alle Stellen (`useInstall` in `pwa.ts`) — mit je eigenem State bot das Menü nach
einem abgelehnten Angebot weiter „installieren“ an.

Nur auf echten Geräten prüfbar (Daniel/Martin): Chrome Android nicht installiert (Kopf-Knopf, Installation läuft durch),
installiert im Tab (Angebot verschwindet), Samsung Internet (Hinweis im Menü), iPhone Safari (Anleitung im Menü). Nach einem
Deploy erst etwa 5 Minuten warten: GitHub Pages hält `index.html` bis zu ~10 Minuten im Cache, ein früher Test sieht den alten Stand.

## Schnellfilter je Ansicht (22.11.2026)

Kalender und Datenbank haben je einen Vorlieben-Speicher (`vorlieben.kalender`, `vorlieben.datenbank`, `web/src/lib/vorlieben.ts`); ein Ansichtswechsel schreibt nichts und nimmt keinen Zustand mit (`router.ts`, `schreiber`). Das Push-Abo liest die Schnellfilter nur aus dem Kalender (`kalenderGrundlage`). Der alte Schlüssel `vorlieben` wird als Kopie gelesen, bis beide neuen existieren (Migrationscode entfällt frühestens 31.01.2027). Im Kalender entfällt „Streambar"/`availableOnly`/`availableExcluded`, in der Datenbank „bestätigt"/`confirmedOnly`/`confirmedExcluded`. Wächter: `check-vorlieben-getrennt.ts`.

## Patch Notes: Fenster von 30 Tagen (12.12.2026)

`auslieferbarePatchnotes` liefert die neuesten `MAX_TAGE` (30) Tage vollständig und neueste zuerst aus, ältere Tage ausdrücklich nicht; der Ordner `data/patchnotes/` darf mehr Tage enthalten (Stand 12.12.2026: 64 Tage nach Anlagetag, 651 Dateien) und braucht kein Archiv, bis eine Löschregel beschlossen ist; alte Einträge sind nur „löschbar“. Die Zusicherung in `pipeline/check-patchnotes.ts` prüft genau das (Untergrenze = Tag an Stelle 30 der absteigenden Tageliste) und Fixtures mit 30, 31 und 45 Tagen; Mutanten: `tools/mutationen/patchnotes-fenster.json`. Vorher stand dort „alle Einträge des Ordners werden ausgeliefert“, gemessen an einer Sicht, in der jeder Eintrag ohne `datum` auf einen festen Tag fiel; der erste Eintrag mit neuem `datum` machte die Prüfung rot (Probe: `datum: '2026-12-12'` → 1 Zusicherung verletzt).