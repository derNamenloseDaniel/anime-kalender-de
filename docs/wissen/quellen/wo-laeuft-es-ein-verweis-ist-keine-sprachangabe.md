## „Wo läuft es" — ein Verweis ist keine Sprachangabe

Ein Stream-Verweis sagt, **dass** ein Titel dort läuft, nicht **in welcher Sprache**. Belegen
kann die Pipeline die deutsche Fassung nur bei ADN (Sprachcode `vde` je Folge) und Crunchyroll
(„(Deutsch)" im Kalender). Bei YouTube, Netflix, Prime Video, Disney+, RTL+, Joyn und Aniverse
gibt es keine Auskunft, die die Pipeline selbst abrufen darf — dort steht „🇩🇪 ?", und das ist die ehrliche Antwort.
(Prime: Die Titelseite trägt die Tonspuren je Folge ohne Login, ein CI-Abruf scheitert aber am CAPTCHA, siehe
„Prime-Titelseite aus einem GitHub-Runner“ unten; Stand 01.11.2026.)

**Crunchyroll ist eine schlechte Quelle über Crunchyroll** (Daniel, 15.08.2026). Die
Serienseite zeigt je nach Betrachter etwas anderes: nicht angemeldet, angemeldet ohne
Abo und angemeldet mit Abo sind drei verschiedene Ansichten. Ein Scraper ohne Anmeldung
sieht deshalb nicht „was es gibt", sondern „was ein Gast sehen darf" — und ein fehlendes
„Deutsch" in der Audio-Zeile ist dann kein Beleg gegen eine Synchro.

Das passt zum Messwert: Der Lauf vom 12./13.08.2026 fand auf nur **151 von 917** Seiten
überhaupt Deutsch, und „Frieren: Beyond Journey's End" steht dort als
`deutschImAngebot: false`. Ein Direktabruf am 15.08.2026 lief zusätzlich in Crunchyrolls
Bot-Sperre (313 Zeichen Seiteninhalt statt einer Seite), klärt also nichts.

Zwei Folgen daraus:

1. **`deutschImAngebot: false` aus diesem Lauf ist kein Beleg**, sondern bestenfalls ein
   schwaches Indiz. Als `dub: false` in den Datensatz darf es nur, wenn ein Mensch es in
   `data/dub-confirmed.yaml` bestätigt hat.
2. **Ein einmal gesetztes `false` muss wieder prüfbar sein.** `scrape-crunchyroll-dub.ts`
   bildet seine Kandidatenliste aus `titles.json` über `stream.dub === undefined` — was
   einmal falsch als `false` erfasst wurde, kommt nie wieder in die Warteschlange. Ein
   Falschnegativ ist damit dauerhaft. Wiedervorlage muss über das Alter der Prüfung
   laufen, nicht über „noch nie geprüft".

- **Eine fremde Anbieter-Schnittstelle belegt nur, was da ist — nie, was fehlt.** Geprüft am
  21.08.2026 an der [Streaming Availability API](https://www.movieofthenight.com/about/api)
  (Movie of the Night): Sie liefert Tonspuren je Folge, getrennt nach `audios` und
  `subtitles`, und traf bei `thunder-3` unseren belegten Stand — Folgen 1 bis 6 mit deutschem
  Ton auf Netflix. Folge 7 kannte sie nicht, **obwohl sie seit dem 19.08. auf Netflix in
  deutscher Fassung liegt** (Daniel, 21.08.2026). Mindestens zwei Tage Verzug. Ein fehlender
  Eintrag heißt dort „noch nicht bekannt", und aus dieser Quelle wird deshalb nie ein
  `dub: false`.

  Zwei weitere gemessene Grenzen derselben Quelle: Ihre **Serienebene widerspricht ihrer
  eigenen Episodenebene** — bei „Frieren" meldet sie oben deutschen Ton bei Crunchyroll,
  während alle 28 Crunchyroll-Episoden `audios: [{"language":"jpn"}]` tragen. Und ihre
  **Staffelzählung ist eine andere als unsere**: „Frieren" ist dort eine Staffel mit 39
  Folgen, „Mushoku Tensei" drei mit 61. Zugeordnet wird über Folgennummern, nie über
  Staffelnummern.


- **Wo der Abruf steht, entscheidet, was er sieht — und Cloud-Läufe stehen in den USA.** Der
  Crunchyroll-Lauf vom 21.08.2026 lief auf GitHub-Runnern und hat **1.655 geprüfte Folgen in
  592 Serien** mit `eligible_region: "US"` archiviert, ausnahmslos. Zwei Folgen daraus, und die
  zweite ist die wichtigere:

  - **Ein `de-DE` in `versions` ist trotzdem ein Beleg.** Die Sprachliste eines Objekts nennt
    die Fassungen, die es gibt — dass die US-Antwort sie kennt, macht sie nicht falsch. Die 226
    Serien mit deutscher Folge bleiben also gültig, und die Kontrollgruppe bestätigt sie: 24 von
    Hand geprüfte Fälle, 24 Treffer.
  - **Ein fehlendes `de-DE` belegt gar nichts.** „Fairy Tail" trägt in der US-Antwort für alle
    drei Blöcke nur `ja-JP, en-US` — Daniel sieht in Deutschland die Folgen 1 bis 277 auf
    Deutsch (22.08.2026). Dasselbe gilt für die Verfügbarkeit: „Dragon Ball" und „Dragon Ball Z"
    liefern vollständige Folgenlisten, während die deutsche Seite „Leider sind die Videos dieser
    Serie nicht mehr verfügbar" zeigt.

  Deshalb steigt `beurteile()` bei `deutschImAngebot: false` aus — **außer** der Eintrag trägt
  `katalog: 'de'` (siehe den nächsten Abschnitt). Im ausgelieferten Datensatz steht bei **keinem**
  der 1.116 Crunchyroll-Verweise ein `dub: false` — die Regel hat gehalten.
