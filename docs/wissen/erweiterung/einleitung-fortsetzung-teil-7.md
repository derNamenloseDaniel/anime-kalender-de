<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 7 von 14), Teil 1: einleitung-fortsetzung.md -->
### Prime teilt eine Staffel in Bände — die Folgenzahl gilt dann für beide

Daniel am 25.08.2026 an „Yu-Gi-Oh! ZEXAL" Staffel 3 (`B0FHGJ7KS1`), mit Bild: „extension
erwartet 96, ausklappbar sind nur 48, weil prime es in 2 volumes gesplittet hat."

Die Staffelliste im Hydration-Block sagt es selbst — und mischt dabei zwei Schreibweisen in
**einer** Liste:

```
B0CB8SGJCZ  Staffel 1, Band 2      sequenceNumber 1
B0GTJV4S7L  Season 1, Volume 2     sequenceNumber 1
B0GV8N71SL  Season 2, Volume 2     sequenceNumber 2   ← gewählt
B0FHGJ7KS1  Season 3, Volume 2     sequenceNumber 3
```

`metadata.episodeCount` nennt dazu „96 Folgen" — die Zahl der **ganzen Staffel 3**. Von dieser
Seite aus erreichbar sind vier Abschnitte (1–8, 9–16, 17–25, 25–48), zusammen 49 Einträge. Der
Knopf wartete auf 96 und stand für immer auf „lädt nach".

**Vollständig ist deshalb, wenn kein Abschnitt mehr aussteht — nicht, wenn eine Zahl erreicht
ist.** Der Mitleser kennt jedes Token, das die Seite genannt hat, und weiß, welche er geholt
hat; er meldet beides als `abschnitte: { gesamt, offen }`. `istVollstaendig()` in `amazon.js`
entscheidet daran und fällt nur dann auf den Zahlenvergleich zurück, wenn die Seite gar keine
Abschnitte nennt (Film, kurze Staffel).

**Ein Textmuster auf „Volume" wäre der falsche Weg gewesen**, und die Liste oben zeigt warum:
Dieselbe Serie führt „Band" und „Volume" nebeneinander, und `sequenceNumber` ist bei beiden
Bänden derselbe. Die Frage „steht noch etwas aus?" beantwortet die Sache direkt, ohne über die
Beschriftung zu raten.

**Und `sequenceNumber` ist dort ein Sortierschlüssel, keine Staffelnummer.** Dieselbe Liste,
vollständig:

```
B0CB8SGJCZ  seq 1    Staffel 1, Band 2
B0GTJV4S7L  seq 1    Season 1, Volume 2
B0GV8N71SL  seq 2    Season 2, Volume 2   ← gewählt
B0FHGJ7KS1  seq 3    Season 3, Volume 2
B01EKI0P2U  seq 101  Season 1, Volume 1
B01EKI0SQ8  seq 201  Season 2, Volume 1
```

Daniel dazu: „yu gi oh zexal has weird seasons." Sechs Einträge für drei Staffeln, zwei
Schreibweisen nebeneinander, Band 2 vor Band 1 — und die beiden Bände 1 tragen 101 und 201.

**Die Adresse trägt genau diese Zahl** (`?ref_=atv_dp_season_select_s101`). Solange
`staffelAusAdresse()` vorn stand, hätte ein Klick auf „Season 1, Volume 1" also **Staffel 101**
gemeldet. `headerDetail.seasonNumber` sagt dagegen sauber 1 — geprüft am gewählten Band, wo es
2 sagt und die Adresse `s2` trägt.

Seit 2.8 gilt deshalb: **`seasonNumber` aus dem Hydration-Block schlägt die Adresse**, und eine
Adresszahl über 50 wird verworfen statt gemeldet. Dazu geht der **Bandname** als eigenes Feld
mit (`band: "Season 2, Volume 2"`) — ohne ihn sähen zwei Meldungen zu „Staffel 2" wie ein
Widerspruch aus, obwohl sie verschiedene Folgen meinen.
