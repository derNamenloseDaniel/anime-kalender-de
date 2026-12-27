<!-- Fortsetzung von „Poster-Gestaltung: Kalender, Kopfleiste, Navigation (26.09.2026)“ (Teil 3 von 3), Teil 1: poster-gestaltung-kalender-kopfleiste-navigation-26-09-2026.md -->
  Seit 13.10.2026 teilt sich das Finale die Kachel mit den anderen Folgen desselben Tages („Folge 13–14/14“, Abschnitt unten) und es gibt als dritte Auszeichnung den Katalog-Release (belegt, sonst „Katalog-Release ≈“).
- **Monat:** Cover ohne Text; Zeigen nennt Titel, Zeit und Folge (`kalender/Schwebe.tsx`), Klick
  öffnet das Panel. „+N“ klappt alle Termine des Tages auf, die TV-Zeile zeigt beim Zeigen (und
  per Klick) die Ausstrahlungen. Ein Klick auf die Tageszahl springt in der Woche zu diesem Tag
  (`lib/ziel-tag.ts`). Unter `sm` ist die ganze Zelle ein Knopf, der den Tag aufklappt — Cover
  von 22 px wären kein Touch-Ziel.
  Discs: leise Zeile „3 im Handel“ statt Cover (27.12.2026; vorher gezählt, nie gezeichnet).
- **Zählung** je Tag und Monat: „8 Termine · 9 im TV“ (`zaehlung()`); Termine sind Streaming und
  Kino — **nicht Disc** (die stehen im eigenen Kasten, seit 30.09.2026) und nicht Fernsehen. Eine
  Null entfällt, der leere Tag sagt „Kein Termin an diesem Tag.“, ein Tag nur mit Fernsehen sagt
  nichts extra — der Kasten daneben sagt es.
- **Tailwind v4 erzeugt `pt-[calc((100%-0.75rem)*0.75)]` nicht — lautlos, ohne Warnung** (gemessen
  26.09.2026 im gebauten CSS). Verschachtelte `calc` stehen deshalb als eigene Klasse in `styles.css`
  (`.ak-breit-cover`); nach jeder arbiträren Klasse im gebauten CSS nachsehen, ob sie angekommen ist.
- **Kino-Karte „Kinosaal“** (12.10.2026, Daniels Wahl E im Mockup T-124): ein Kino-Termin ohne Staffelring und ohne zweiten
  Anbieter (`istKinoSaal`, `kalender/KinoBuehne.tsx`) nimmt zwei Spalten, so hoch wie die Nachbarn (`ak-breit-cover`); das Cover
  ist ein Fenster (78 % × 68 %) zwischen Vorhängen und Querbehang mit „Kino“, alles CSS (`.ak-saal-*` in `styles.css`, kein Bild,
  keine Animation). Die Unterzeile entfällt. Mehrere Kino-Termine am Tag sind je eine eigene Reihe; ein Staffelfinale trägt nie Vorhänge.
- **Vergangenes** dimmt nur Bilder (`.ak-vorbei`), Text wechselt auf `--ak-leise` — `opacity` am
  ganzen Tag drückte jeden Text unter 4,5:1 (axe, 26.09.2026).
- **Schwebekarten** (`Schwebe.tsx`) stehen nie über der Kopfleiste oder dem Auslöser und rollen
  in sich; per Klick geöffnet bekommen sie den Fokus, Escape schließt und gibt ihn zurück.
- **Wiederholungen** eines Tages bündelt weiter `buendeleTermine()`: im TV-Kasten „+2, zuletzt um 18:50“ (eine weitere: „+1 um 17:35“; die Zeit ist der Beginn der letzten Sendung, nicht ihr Ende)
  (Klick nennt die Zeiten), bei Streaming „+N Folgen“; nie über Sender hinweg, ausgebliebene Termine
  und Premieren nie eingeklappt. Zusicherung: `check:logic`, „Bündel: …“.
- **Ein Titel bei mehreren Streaming-Anbietern am selben Tag** ist eine Kachel (`vereineAnbieter()`, 12.10.2026, Daniel:
  Reborn as a Space Mercenary, Crunchyroll + Prime Video): Farbleiste geteilt, Angaben je Anbieter
  (`AnbieterAngaben.tsx`; was gleich ist, steht einmal), in Woche und Monat. Ausgebliebenes, Premieren und Termine mit
  Sprachhinweis bleiben eigene Kacheln. Zusicherung: `pipeline/check-kachel-anbieter.ts`; Code `web/src/lib/anbieter-kachel.ts`, die Nein-Wiedervorlage (`quellen.md`, 13.10.2026) liest dieselbe Kachel als Widerruf eines Nein. Der Tageskopf („7 Termine“)
  zählt weiter Termine je Anbieter.
- **Farben und Schriften:** Variablen `--ak-*` je Thema in `styles.css`, in Tailwind `bg-ak-grund`,
  `text-ak-leise` usw.; Schrift E (25.10.2026): Systemschrift im Text, Serifen-Stack in Überschriften (`--ak-schrift-*`), keine Webschrift — nichts geht über Google
  Fonts, nichts übermittelt eine IP-Adresse (Vorschaubilder nutzen weiter Unbounded/Manrope serverseitig, `og-schriften.ts`).
- Die Handy-Leiste liegt per Portal am `body` (unter `backdrop-filter` bezöge sich `fixed` sonst auf
  die Kopfleiste); die Seite hält unter `md` unten Platz für sie frei.
- **Steuerleiste unten** (27.09.2026, Daniel: „einfach immer unten am rand anzeigen"): Woche/Monat,
  Filter, ‹ heute ›, Datumssprung docken als Pille unten an (`Steuerleiste` in `KalenderKopf.tsx`,
  `data-steuerleiste`), auf dem Handy über der Navigation. Das Filterfeld öffnet als Blatt darüber,
  Escape schließt es. Die Seite hält im Kalender unten Platz frei (`FUSS_ABSTAND` in `App.tsx`),
  Schwebekarten enden an der Oberkante der Leiste.
- **Sprung zu heute** beim Laden der Woche und beim Klick aufs Logo, auf jeder Breite
  (`useSprungZuHeute`, Ereignis `ak-zu-heute`) — die Poster-Woche steht auch am Rechner untereinander.
