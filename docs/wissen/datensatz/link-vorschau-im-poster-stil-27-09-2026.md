## Link-Vorschau im Poster-Stil (27.09.2026)

`pipeline/build-og.ts` zeichnet die 1200×630-Bilder jetzt wie die Seite (`lib/og-karte.ts`): Cover
links, Anbieter-Chips, Titel in Unbounded, Eckdaten als Raster, Wortmarke. **Seit 20.10.2026 (Fassung
`kino-1`, Daniels Wahl F8):** Layout „Kino" — Cover als Plakat rechts und unscharf als Hintergrund,
links Marke „Block AK" (`lib/og-marke.ts`) mit Wortmarke, Titel, Datumsmarke (`terminKopf` in
`lib/og-termin.ts`) mit Folgen daneben, Chips unten; das Standardbild (`lib/og-standard-bild.ts`) trägt
Glut, Wasserzeichen und drei Aussagen, ohne Datum in der Kennung. Der Raster-Absatz oben und die
Schriften darunter stimmen weiter; Raster, Genres und Label entfielen. Zu wissen:

- **Schriften:** Pango (in sharp) liest weder WOFF noch eine eigene fontconfig-Datei — beides fällt
  lautlos auf eine Ersatzschrift zurück. `lib/og-schriften.ts` packt die WOFF aus `@fontsource` in
  TTF um und gibt jedem Schnitt einen eigenen Familiennamen („AKfett"): Pango hält je Familie nur
  den zuerst geladenen Schnitt, „Manrope 600" kam sonst als 800 heraus.
- **Fassung:** `public/og/fassung.txt`. Weicht sie von `FASSUNG` ab, zeichnet der nächste
  Bestandslauf alle Bilder neu — sonst erreichte ein neues Aussehen nur neue Releases. Bei jeder
  Änderung an `og-karte.ts` hochzählen. Stichproben lokal: `npx tsx pipeline/build-og.ts --nur
  default,<slug>` (danach `git checkout public/og`).
- **Caches der Netze:** Messenger merken sich das Bild zur Bild-Adresse. Deshalb hängt an jeder
  `og:image`-Adresse `?v=<Fassung>` (`lib/og-fassung.ts`, auch an der Startseite) — eine neue
  Fassung ist für sie ein neues Bild. Die Seite selbst holen sie erst nach Ablauf ihres Caches neu;
  sofort wirkt der Facebook-Debugger („Scrape Again", gilt auch für WhatsApp).
  **Ein angehängtes `?v=0` an der Seitenadresse hilft nicht:** `og:url` zeigt auf
  `https://anime-kalender.de/`, Facebook und WhatsApp werten jede Variante als diese Adresse und
  zeigen deren gespeicherte Vorschau (27.09.2026, live geprüft: Seite und Bild waren neu).
- **Inhalt:** ohne künftigen Termin „Erste Folge"/„Erschienen" statt „Nächste Folge", Katalogtitel
  „Im Angebot seit"; das Standardbild zählt aus `meta.json` (vorher 504 aus `titles-core`).
- Titelseiten (`/t/…`) behalten Banner oder Cover von AniList: eigene Bilder für 2.781 Titel wären
  rund 170 MB zusätzlich im Repo (899 Release-Bilder = 54 MB).
