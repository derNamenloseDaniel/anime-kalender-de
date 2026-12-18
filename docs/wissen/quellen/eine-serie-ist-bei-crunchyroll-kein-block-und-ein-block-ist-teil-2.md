<!-- Fortsetzung von „Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie“ (Teil 2 von 7), Teil 1: eine-serie-ist-bei-crunchyroll-kein-block-und-ein-block-ist.md -->
### Wie eine Folge eindeutig wird — gemessen am 25.08.2026

Daniel: „du musst herausfinden wie du episoden eindeutig zuordnen kannst." Die Antwort steht in
der Antwort der API selbst; sie wurde bisher nur nicht gelesen. **Jede Folge nennt ihre
sämtlichen Sprachfassungen mit**:

```
identifier            GR751KNZY|S2|E26          Serie | Staffel | Folge
episode_air_date      2017-04-01T…+09:00        japanische Erstausstrahlung
slug_title            beast-titan               englischer Slug, sprachunabhängig
versions[]            ja-JP*, en-US, pt-BR, es-419, de-DE, es-ES, pl-PL
```

**`versions` ist der Schlüssel, und er hängt an der Folge, nicht am Block.** Damit wird die
Frage „gibt es diese Folge auf Deutsch" beantwortet, ohne dass man den richtigen Block erraten
muss — der Fehler, an dem Detektiv Conan gescheitert ist. Gemessen an zwei Serien:

| Serie | Block | Folgen mit `de-DE` |
|---|---|---|
| Attack on Titan, Staffel 2 (`GR49C7303`) | Originalblock | **12 von 12** |
| Blue Exorcist, Kyoto Saga (`GY9P57Z9R`) | Originalblock | **0 von 12** |
| Blue Exorcist, Shimane Illuminati (`GRDQCGKJ0`) | eigener Block | trägt `de-DE` |

Blue Exorcist zeigt, warum die Serienebene nicht genügt: **Dieselbe Serie ist blockweise
verschieden** — eine Staffel deutsch, die andere nicht. Ein Urteil über „die Serie" ist
deshalb immer entweder zu großzügig oder zu streng.

**Und über Anbieter hinweg trägt nur `episode_air_date`.** Folgennummern taugen nicht: Prime
führt in einer Liste die deutsche Zählung (149–151) neben der japanischen Gesamtzählung
(1146–1148), Crunchyroll vergibt bei Blue Exorcist eine Staffelnummer der Form `S00095473`.
Die japanische Erstausstrahlung ist dagegen ein Datum, das keine Plattform neu vergibt — sie
ist der gemeinsame Anker zu AniList und zu jedem anderen Dienst. Als zweiter Anker dient
`slug_title`: Er ist englisch und ändert sich mit der Tonspur nicht.


**Die japanische Erstausstrahlung allein genügt nicht — gemessen an 1.416 Folgen aus 24
Serien und 80 Blöcken.** Daniel hatte den Prüfweg vorgegeben: „prüf das am besten an
beispielen die gleichzeitig oder fast gleichzeitig erschienen sind und an combined episodes."

| Prüfung | Befund |
|---|---|
| zwei **verschiedene** Folgen mit demselben Datum im selben Block | **188** |
| kombinierte Folgen (`episode` als „1-2") | 0 |
| Folgen ohne `episode_number` | 2 |
| `episode_number` weicht von `sequence_number` ab | 1 |

Der Bruch hat einen Namen: **Katalogtitel**. Bei JoJo (`GRZXCM7PM`) tragen alle Folgen den
`2021-11-18` — das ist der Tag, an dem Crunchyroll die Serie ins Angebot genommen hat, nicht
die japanische Erstausstrahlung von 2012. `episode_air_date` meint bei Wochenserien die
Ausstrahlung und bei Katalogtiteln die Aufnahme, und die Antwort verrät nicht, welches von
beidem sie gerade ist.

Die beiden anderen Befunde zeigen, warum auch `episode_number` allein nicht trägt: „PV1"
kommt ohne Nummer (`sequence_number: 0` — ein Trailer, keine Folge), und Specials tragen
gebrochene Werte (`6.5`, `8.5`), wobei eines davon `episode_number: 2` neben
`sequence_number: 8.5` führt.

**Was daraus folgt, ist eine Kombination statt eines Werts:**

| Zweck | Schlüssel |
|---|---|
| Folge **innerhalb** Crunchyroll | `series_id` + `season_sequence_number` + `sequence_number` |
| dieselbe Folge in einer anderen Tonspur | `versions[].guid` — die Folge nennt ihre Fassungen selbst |
| Folge **über Anbieter hinweg** | `episode_air_date`, **aber nur wenn es innerhalb des Blocks variiert**; sonst fällt es auf die Nummer zurück |
| „ist das überhaupt eine Folge" | `sequence_number` ganzzahlig und ≥ 1 — Trailer tragen 0, Specials Brüche |

**Für die Sprachfrage braucht es die Zuordnung gar nicht.** `versions[].audio_locale` steht an
der Folge selbst; ob es sie auf Deutsch gibt, ist damit ohne jeden Abgleich beantwortet. Die
Zuordnung wird erst gebraucht, wenn der Befund an unsere Folgennummern gehängt wird — und dort
ist die Reihenfolge maßgeblich, nicht das Datum.

