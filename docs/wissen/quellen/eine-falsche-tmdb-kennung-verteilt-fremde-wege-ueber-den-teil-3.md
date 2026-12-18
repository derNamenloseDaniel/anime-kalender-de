<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 3 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
### Die Crunchyroll-Fragezeichen liegen an der Zuordnung, nicht an der Quelle

Daniel am 07.09.2026 zur „Wo sehen?"-Liste: „39 Fragezeichen? wir haben
crunchyroll automatisiert, es sollte 0 fragezeichen geben, wieso funktioniert
unser automatismus nicht perfekt..."

Gemessen: 35 Crunchyroll-Verweise ohne Sprachurteil — 18 MOVIE, 4 OVA, 1
SPECIAL, 12 TV.

**Die erste Erklärung war falsch, und das gehört hierher.** Weil
`data/cr-katalog-de.json` in jedem Eintrag `typ: series` trägt, lag der Schluss
nahe, der Katalog kenne keine Filme. Er stand schon als Lehre geschrieben, als
die Messung ihn widerlegte: `discover/browse?type=movie_listing` meldet 69
Filme, davon 44 mit deutschem Ton — und **alle 69 stehen bereits im
gespeicherten Katalog**. Crunchyroll gibt in `it.type` schlicht für jeden
Eintrag `series` aus; unser Feld übernimmt das ungeprüft. Die Quelle ist
vollständig, das Etikett ist es nicht.

Die Lehre daraus ist die ältere: **Ein Feld, das überall denselben Wert trägt,
beschreibt nichts** — es ist die Vermutung wert, dass es gar nicht gefüllt wird.
Bevor eine Lücke der Quelle zugeschrieben wird, wird die Quelle gefragt.

**Woran es wirklich liegt:** Crunchyroll führt Filme unter Kurznamen. „Fruits
Basket -prelude-" heißt dort „-prelude-", „Free! -Timeless Medley- Kizuna"
heißt „The Bond". Von 23 Film-, OVA- und Special-Verweisen ist über den Titel
genau **einer** zuzuordnen. Ein Namensvergleich löst das nicht und darf es auch
nicht: Ein Namensteil trifft immer den Reihennamen, und die Serie vererbt ihre
Sprache nicht an ihre Filme (fünf „Free!"-Filme zeigen auf die Serienadresse,
die Chunibyo-OVA auf ihre Serie, „Promised Neverland Staffel 2" auf Staffel 1).

**Der tragfähige Weg ist die Kennung in der Adresse, und er ist gemessen.**
`content/v2/cms/objects/<Kennung>?locale=de-DE` löst eine `/watch/<ID>/`-Adresse
auf und nennt die Tonspur **des Videos** — nicht die Liste der verfügbaren
Sprachen. An sechs Fällen geprüft (07.09.2026):

| Titel | Kennung | Antwort |
|---|---|---|
| given: To the Sea | `GE00266947DEDE` | `audio_locale: de-DE`, Serie `GRG5WWD4R` |
| Rascal … Sister Venturing Out | `G0DUMXDPZ` | `audio_locale: ja-JP`, Serie `GYW4MG9G6`, Folge 1 |
| Rascal … Knapsack Kid | `GWDU73EX8` | `audio_locale: ja-JP`, Serie `GYW4MG9G6`, Folge 3 |
| Millennium Actress, One-Punch-Man-OVAs (2×) | `GPWUKPVP4` u. a. | HTTP 404 — die Video-Kennung ist abgelaufen |

**Und die Auswertung braucht die Unterscheidung vom 15.08.2026.** `de-DE` am
Video ist ein sicheres **Ja**. `ja-JP` ist **kein** sicheres Nein: Eine deutsche
Fassung hat bei Crunchyroll eine **eigene** Videokennung, und dass wir sie nicht
kennen, ist keine Auskunft über sie. Ein Nein entsteht erst, wenn zusätzlich der
Serieneintrag im Katalog kein `de-DE` führt. Wer das überspringt, wiederholt die
975 Falschangaben, die genau aus dieser Verwechslung entstanden sind.

Ein 404 sagt nichts über die Tonspur, aber viel über den Verweis: Die Adresse
führt ins Leere und gehört geprüft.

**JustWatchs `/watch/<Kennung>` ist kein Beleg für das Werk (13.10.2026).** Zwei Fälle aus PR 1126, per `cms/objects/<Kennung>?locale=de-DE` nachgeprüft: Black Butler (2008, 24 Folgen) bekam `GVWU82XX0` — das ist Folge 1 der **Spanisch**-Synchro von „Emerald Witch Arc" (2024); der deutsche Katalog führt unter der Serie nur die zwei 2024er Staffeln. Magic Kaito 1412 (24 Folgen) bekam `GX9UQD7XQ` — das ist Folge 1 der 12-Folgen-Serie `GMEHMENQM`, deren Folgentitel in aniSearch beim Titel 8310 (Magic Kaito 2010) an gleicher Stelle stehen (10 von 12 wörtlich), bei 1412 an keiner. Beide Wege sind per Handbeleg `available: false` gestrichen. Vor einem Handbeleg aus einer Kennung also Serie, Staffel, Folgenzahl und Tonspur **der Kennung** lesen, nicht nur ihr `de-DE`.

**Alle Crunchyroll-Wege aus JustWatch nachgeprüft (13.10.2026, Fälle und Belege in `daniel-zum-abarbeiten/archiv/listen/2026-10/cr-justwatch-wege-pruefung.md`).** Prüfweg: Kennung über `cms/objects` auflösen, Staffel über `number_of_episodes`, Folgentitel an gleicher Stelle wörtlich gegen `data/anisearch-folgen.json` (ähnlich genügt nicht), Serie muss `de-DE` führen. Zwei Lücken lassen einen Nein-Handbeleg wirkungslos: `uebernehmeAnbieter` in `bau/cartoon-zu-anime.ts` legt den Anbieter danach neu an, und der erste Block in `bau/11-2-justwatch.ts` kennt `handNein` nicht — vor einem Handbeleg deshalb im Bau-Vergleich nachsehen, ob er wirkt.
