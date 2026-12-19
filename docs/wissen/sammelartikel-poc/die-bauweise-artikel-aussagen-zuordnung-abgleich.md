## Die Bauweise: Artikel → Aussagen → Zuordnung → Abgleich

1. **Lesen** (`lib/aussagen-anime2you.ts`, `lib/aussagen-crunchyroll.ts`): Ein Artikel wird zu einer Liste
   von **Aussagen** — je Titel eine: `titel`, `zusatz` („Staffel 2"), `art` (`start`, `omu-start`,
   `synchro-angekuendigt`), `plattformen`, `datum` mit `datumBedeutung` (genannt / OmU-Start / Tag der
   Meldung), `deutsch` (`ja` / `nein` / `angekuendigt` / `unklar`), `woechentlich`, `zeit`, `folgen`, die
   Quelle mit Veröffentlichungs- und Änderungsdatum, das **Zitat** (die gelesenen Zeilen) und eine
   **Konfidenz** (`lib/aussagen.ts`, `konfidenz()`): das schwächste Glied aus Sprache (genannt 0,95,
   angekündigt 0,9, nicht genannt 0,5), Tag (genannt 0,95, „ab sofort" = Tag der Meldung 0,8, nur Monat 0,7,
   keiner 0,6) und Anbieter (genannt 1, sonst 0,6).
2. **Zuordnen** (`lib/aussagen-zuordnung.ts`): Name **und** Japan-Start, nie Name allein — bei einem
   Simulcast muss `jpStart` des Kandidaten innerhalb von 7 Tagen um den genannten Tag liegen (`ANKER_TAGE`;
   gemessen: 90 × 0 Tage, 46 × 1, 1 × 2, 2 × 7 — Netflix zeigt „Dragon Ball Super: Beerus" eine Woche nach
   Japan). Erst der genaue Name (inklusive Synonyme, Staffelangaben normiert: „2nd Season", „Staffel 2",
   „II" → `s2`), dann der Wortvergleich wie `bewerteTreffer` (geteilt ×2, fremd und fehlend je −1, kein
   fehlendes Wort erlaubt). „Film"/„The Movie" verlangt einen Film, „Staffel" keinen; ein aniSearch-Doppel
   desselben Jahres neben dem AniList-Titel fällt weg. Was nicht eindeutig ist, bleibt **offen** mit Grund und
   Kandidaten; ein Zusatz, der keine Staffel benennt („Staffel 4 bis 8", „Episode 121 bis 240",
   „Sonderfolgen"), wird zum `vorbehalt` an der Zuordnung.
3. **Abgleichen** (`bestandZu()`, Stand 11.12.2026 in `lib/aussagen-abgleich.ts`, am 08.10.2026 in `sammelartikel-poc.ts`): `bekannt` (Release desselben Anbieters am
   selben Tag bzw. Ankündigung/Synchro-Beleg vorhanden), `abweichend` (anderer Tag), `neu`.

Kein Schritt braucht ein Sprachmodell: Die Artikel folgen einer festen Vorlage (Kopfzeile in Guillemets,
darunter `Start:`/`Sprache:`/`Stream:`/`Hinweis:`; Crunchyroll `OmU:`/`DE:`). Wo ein Modell helfen würde,
steht unten.
